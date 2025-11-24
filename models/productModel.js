import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true }, // ✅ number type
  description: { type: String },
  category: { type: String },
  image: { type: String },
  imagePublicId: { type: String },
});

const Product = mongoose.model("Product", productSchema);

export default Product;
