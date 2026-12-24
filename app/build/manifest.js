// The Store package says it may leave out Windows' yellow capture frame (a capability Windows 11 knows; older ones pass over it).
const fs = require('fs');
exports.default = async function (file) {
  let x = fs.readFileSync(file, 'utf8');
  if (!x.includes('graphicsCaptureWithoutBorder')) {
    x = x.replace(/<Package\s/, '<Package\n   xmlns:uap11="http://schemas.microsoft.com/appx/manifest/uap/windows10/11"\n   IgnorableNamespaces="uap11"\n')
      .replace(/(<rescap:Capability Name="runFullTrust"\s*\/>)/, '<uap11:Capability Name="graphicsCaptureWithoutBorder"/>\n    $1');
    if (!x.includes('uap11:Capability') || !x.includes('IgnorableNamespaces')) throw new Error('the package manifest looks different: the capability was not added');
    fs.writeFileSync(file, x);
  }
  console.log('  manifest: yellow frame may be left out');
};
