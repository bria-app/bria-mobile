import { registerRootComponent } from "expo";
import { LoadSkiaWeb } from "@shopify/react-native-skia/lib/module/web";

// In a browser Skia arrives as a download; on a phone it is part of the app. The app is required only
// then, because its shader is made while the module loads.
LoadSkiaWeb({ locateFile: (file: string) => `/${file}` }).then(() => {
  registerRootComponent(require("./App").default);
});
