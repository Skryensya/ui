import type { Config } from "stylelint";
import plugins from "./index.js";

/** The one preset: both rules report an override that does nothing, so there is no softer reading of them. */
const recommended: Config = {
  plugins,
  rules: {
    "skryensya/known-styling-hooks": true,
    "skryensya/no-output-hook-override": true,
  },
};

export default recommended;
