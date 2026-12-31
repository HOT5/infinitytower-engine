export { builtins, createProfile, reload, project } from "./legacy-builtins";
import feature0 from "./modules/laminator/index";
import feature1 from "./modules/production/index";
import feature2 from "./modules/stock/index";

export const featureEntries = Object.freeze([feature0, feature1, feature2]);
export const behaviorDigest = "abce7e7d11bc5cae503e3e6493e1a4677ef32918191e4a36c890e1c94ec6cc7a";
