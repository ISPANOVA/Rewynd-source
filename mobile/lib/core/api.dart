import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:cross_file/cross_file.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

typedef J = Map<String, dynamic>;

/// The address of the server (a local copy is used in tests: --dart-define=QBASE=http://localhost:8799).
const String kBase = String.fromEnvironment('QBASE', defaultValue: 'https://qumrh.com');

class ApiError implements Exception {
  ApiError(this.code, this.status, [this.body = const {}]);
  final String code;
  final int status;
  final J body;
  bool get offline => status == 0;
  @override
  String toString() => code;
}

class Api {
  Api._();
  static final Dio _dio = Dio(BaseOptions(
    baseUrl: kBase,
    connectTimeout: const Duration(seconds: 15),
    receiveTimeout: const Duration(seconds: 30),
    validateStatus: (_) => true,
    responseType: ResponseType.plain,
    headers: {'x-qumrh': 'phone'},
  ));
  static String token = '';
  /// The server no longer knows this sign-in; [why] is its answer (error 'banned' with the reason, when that is what happened).
  static void Function(J why)? onSignedOut;

  /// The server wants the account activated before this.
  static void Function()? onActivate;

  static Map<String, String> get _auth => token.isEmpty ? {} : {'authorization': 'Bearer $token'};

  static J _read(Response<dynamic> r, String path) {
    J j = {};
    try {
      final d = r.data;
      final o = d is String ? jsonDecode(d) : d;
      if (o is Map) j = Map<String, dynamic>.from(o);
      if (o is List) j = {'list': o};
    } catch (_) {}
    final s = r.statusCode ?? 0;
    // (an answer to a request of an earlier sign-in says nothing about this one)
    if (s == 401 && token.isNotEmpty && r.requestOptions.headers['authorization'] == 'Bearer $token' && !path.startsWith('/api/s/login') && !path.startsWith('/api/s/password')) {
      onSignedOut?.call(j);
    }
    if (s == 403 && j['error'] == 'activate') onActivate?.call();
    if (s < 200 || s >= 300) throw ApiError('${j['error'] ?? 'HTTP $s'}', s, j);
    return j;
  }

  static ApiError _net(DioException e) {
    if (e.type == DioExceptionType.cancel) return ApiError('cancelled', -1);
    return ApiError('offline', 0);
  }

  static Future<J> _call(String method, String path, {Object? body, Map<String, dynamic>? query}) async {
    try {
      final r = await _dio.request<dynamic>(path,
          queryParameters: query,
          data: body == null ? null : jsonEncode(body),
          options: Options(method: method, headers: {..._auth, if (body != null) 'content-type': 'application/json'}));
      return _read(r, path);
    } on DioException catch (e) {
      throw _net(e);
    }
  }

  static Future<J> get(String path, {Map<String, dynamic>? query}) => _call('GET', path, query: query);
  static Future<J> post(String path, [Object? body, Map<String, dynamic>? query]) => _call('POST', path, body: body, query: query);
  static Future<J> put(String path, [Object? body]) => _call('PUT', path, body: body);
  static Future<J> patch(String path, Object body) => _call('PATCH', path, body: body);
  static Future<J> del(String path, {Map<String, dynamic>? query}) => _call('DELETE', path, query: query);

  /// Sends a file (or a piece of one) as the body of the request.
  static Future<J> sendFile(String method, String path, XFile file,
      {required String type, Map<String, dynamic>? query, int start = 0, int? end, void Function(int sent, int total)? onProgress, CancelToken? cancel}) async {
    final size = await file.length();
    final stop = end ?? size, len = stop - start;
    final Object data = kIsWeb ? Uint8List.sublistView(await file.readAsBytes(), start, stop) : file.openRead(start, stop);
    return _send(method, path, data, len, type, query, onProgress, cancel);
  }

  static Future<J> sendBytes(String method, String path, Uint8List bytes, {required String type}) =>
      _send(method, path, kIsWeb ? bytes : Stream.value(bytes), bytes.length, type, null, null, null);

  static Future<J> _send(String method, String path, Object data, int len, String type, Map<String, dynamic>? query,
      void Function(int, int)? onProgress, CancelToken? cancel) async {
    try {
      final r = await _dio.request<dynamic>(path,
          queryParameters: query,
          data: data,
          cancelToken: cancel,
          onSendProgress: onProgress == null ? null : (a, _) => onProgress(a, len),
          options: Options(
              method: method,
              sendTimeout: const Duration(minutes: 30),
              receiveTimeout: const Duration(minutes: 5),
              headers: {..._auth, 'content-type': type, if (!kIsWeb) 'content-length': len}));
      return _read(r, path);
    } on DioException catch (e) {
      throw _net(e);
    }
  }

  /// Downloads a file to a path with progress.
  static Future<void> download(String url, String to, {void Function(double)? onProgress, CancelToken? cancel}) async {
    try {
      final r = await _dio.download(url, to,
          cancelToken: cancel,
          options: Options(receiveTimeout: const Duration(minutes: 30), responseType: ResponseType.stream),
          onReceiveProgress: (a, b) => onProgress?.call(b > 0 ? a / b : 0));
      if ((r.statusCode ?? 0) >= 300) throw ApiError('download', r.statusCode ?? 0);
    } on DioException catch (e) {
      throw _net(e);
    }
  }

  /// A plain text answer (the logs of a ticket).
  static Future<String> text(String path) async {
    try {
      final r = await _dio.get<String>(path, options: Options(headers: _auth, receiveTimeout: const Duration(minutes: 2)));
      if ((r.statusCode ?? 0) >= 300) throw ApiError('download', r.statusCode ?? 0);
      return r.data ?? '';
    } on DioException catch (e) {
      throw _net(e);
    }
  }

  static Future<Uint8List> bytes(String url) async {
    try {
      final r = await _dio.get<List<int>>(url, options: Options(responseType: ResponseType.bytes));
      if ((r.statusCode ?? 0) >= 300 || r.data == null) throw ApiError('download', r.statusCode ?? 0);
      return Uint8List.fromList(r.data!);
    } on DioException catch (e) {
      throw _net(e);
    }
  }

  /// Any other address (a Discord channel's webhook).
  static Future<bool> postOut(String url, J body) async {
    try {
      final r = await _dio.post<dynamic>(url, data: jsonEncode(body), options: Options(headers: {'content-type': 'application/json'}));
      return (r.statusCode ?? 500) < 300;
    } on DioException {
      return false;
    }
  }

  static String randomState() {
    const a = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    final r = Random.secure();
    return List.generate(36, (_) => a[r.nextInt(a.length)]).join();
  }
}

/// The sign-in key lives in the phone's own key store; if that is not available, in the app's private settings.
class Vault {
  static const _s = FlutterSecureStorage(iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock));
  static Future<String> read() async {
    try {
      final v = await _s.read(key: 'qtok').timeout(const Duration(seconds: 4));
      if (v != null && v.isNotEmpty) return v;
    } catch (_) {}
    return (await SharedPreferences.getInstance()).getString('qtok') ?? '';
  }

  static Future<void> write(String t) async {
    final p = await SharedPreferences.getInstance();
    var ok = false;
    try {
      if (t.isEmpty) {
        await _s.delete(key: 'qtok').timeout(const Duration(seconds: 4));
      } else {
        await _s.write(key: 'qtok', value: t).timeout(const Duration(seconds: 4));
        ok = await _s.read(key: 'qtok').timeout(const Duration(seconds: 4)) == t;
      }
    } catch (_) {}
    if (t.isEmpty || ok) {
      await p.remove('qtok');
    } else {
      await p.setString('qtok', t);
    }
  }
}
