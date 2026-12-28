const fs = require('node:fs/promises');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

// The ads SDK brings in WorkManager, which creates this class by reflection as the app starts.
// Without the rule, R8 removes its constructor and a release build crashes on launch.
const RULE = `-keep class androidx.work.impl.WorkDatabase_Impl {
    public <init>();
}`;

module.exports = (config) => withDangerousMod(config, ['android', async (mod) => {
  const file = path.join(mod.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
  const rules = await fs.readFile(file, 'utf8');
  if (!rules.includes(RULE)) await fs.appendFile(file, `\n${RULE}\n`);
  return mod;
}]);
