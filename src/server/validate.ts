import sharp from "sharp";
import { images } from "../content/model";
import { files } from "./files";
async function validate() {
  for (const i of images(files.read())) {
    const { info } = await sharp("public" + i.src, { failOn: "warning" })
      .raw()
      .toBuffer({ resolveWithObject: true });
    if (info.width !== i.width || info.height !== i.height) throw Error(i.src);
  }
}
void validate();
