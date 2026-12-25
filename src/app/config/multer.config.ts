import { cloudinaryUpload } from "./cloudinary.config";
import multer from "multer";

const storage: multer.StorageEngine = {
  _handleFile(_request, file, callback) {
    const safeName = file.originalname
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/\./g, "-")
      .replace(/[^a-z0-9.-]/g, "");
    const extension = file.originalname.split(".").pop() || "file";
    const publicId = `${Math.random().toString(36).slice(2)}-${Date.now()}-${safeName}.${extension}`;
    const uploadStream = cloudinaryUpload.uploader.upload_stream(
      { public_id: publicId },
      (error, result) => {
        if (error) return callback(error);
        if (!result) return callback(new Error("Cloudinary returned no upload result"));
        callback(null, {
          filename: result.public_id,
          path: result.secure_url,
          size: result.bytes,
        });
      },
    );
    file.stream.pipe(uploadStream);
  },
  _removeFile(_request, file, callback) {
    const publicId = file.filename;
    if (!publicId) return callback(new Error("Cloudinary public ID is missing"));
    void cloudinaryUpload.uploader.destroy(publicId).then(
      () => callback(null),
      (error: Error) => callback(error),
    );
  },
};


export const multerUpload = multer({ storage: storage })
