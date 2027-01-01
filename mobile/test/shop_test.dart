import 'package:flutter_test/flutter_test.dart';
import 'package:qumrh/core/shop.dart';

void main() {
  test('the account id written the way the server reads it', () {
    expect(Shop.uuid('X6t3gn9eXyfw'), '0c583674-3367-6e39-6558-796677000000');
    expect(Shop.uuid(''), null);
    expect(Shop.uuid('a' * 16), null);
  });
}
