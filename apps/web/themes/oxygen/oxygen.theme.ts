// The oxygen theme. `astryx experimental theme editor` wrote this file once and never changes it again.
// The checked settings live in oxygen.settings.json and the generated oxygen.settings.ts;
// change them with `astryx experimental theme editor set oxygen ...`. Add your own changes below: they win over the settings.
import {defineTheme} from '@astryxdesign/core/theme';
import {oxygenSettings} from './oxygen.settings';

export const oxygenTheme = defineTheme({
  extends: oxygenSettings,
  name: 'oxygen',
});
