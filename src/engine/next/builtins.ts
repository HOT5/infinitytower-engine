export { builtins, createProfile, reload, project } from "./legacy-builtins";
import feature0 from "./modules/laminator/index";
import feature1 from "./modules/production/index";
import feature2 from "./modules/stock/index";

export const featureEntries = Object.freeze([feature0, feature1, feature2]);
export const behaviorDigest = "9acac9301b88f4e5e773b8d84cc8335aa47ff2bbd28356a166c9b58562feac49";
