import fs from "fs";
import Product from "../models/productModel.js";
import cloudinary from "../config/cloudinary.js";

// ✅ Get All Products
export const getProducts = async (req, res) => {
  try {
    const products = await Product.find();
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ✅ Get Single Product by ID
export const getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product)
      return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ✅ Create Product (with Cloudinary rollback protection)
export const createProduct = async (req, res) => {
  let uploadedResult = null;

  try {
    // 1️⃣ Validate data BEFORE uploading
    const { name, price, description, category } = req.body;

    if (!name || !price || isNaN(price)) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(400).json({
        error: "Invalid data — please provide a valid name and numeric price.",
      });
    }


    
    // 2️⃣ Upload image to Cloudinary only if data valid
    if (req.file) {
      uploadedResult = await cloudinary.uploader.upload(req.file.path, {
        folder: process.env.CLOUDINARY_FOLDER || "ecommerce_products",
      });
      fs.unlinkSync(req.file.path); // remove temp file
    } 


    // 3️⃣ Save to MongoDB
    const product = new Product({
      name,
      price: Number(price),
      description,
      category,
      image: uploadedResult?.secure_url || "",
      imagePublicId: uploadedResult?.public_id || "",
    });

    const saved = await product.save();

    res.status(201).json({
      message: "✅ Product created successfully",
      item: saved,
    });
  } catch (err) {
    console.error("❌ Error creating product:", err);

    // 4️⃣ Rollback Cloudinary if Mongo save fails
    if (uploadedResult?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedResult.public_id);
        console.log(
          "🧹 Rolled back unused Cloudinary image:",
          uploadedResult.public_id
        );
      } catch (cleanupErr) {
        console.error("⚠️ Failed to clean Cloudinary:", cleanupErr);
      }
    }

    res.status(500).json({ error: "Server error while adding product." });
  }
};

// ✅ Update Product
export const updateProduct = async (req, res) => {
  try {
    const existing = await Product.findById(req.params.id);
    if (!existing)
      return res.status(404).json({ message: "Product not found" });

    let imageUrl = existing.image;
    let publicId = existing.imagePublicId;

    if (req.file) {
      if (publicId) await cloudinary.uploader.destroy(publicId);

      const result = await cloudinary.uploader.upload(req.file.path, {
        folder: process.env.CLOUDINARY_FOLDER || "ecommerce_products",
      });

      imageUrl = result.secure_url;
      publicId = result.public_id;
      fs.unlinkSync(req.file.path);
    }

    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      {
        name: req.body.name,
        price: req.body.price,
        description: req.body.description,
        category: req.body.category,
        image: imageUrl,
        imagePublicId: publicId,
      },
      { new: true }
    );

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ✅ Delete Product
export const deleteProduct = async (req, res) => {
  try {
    const existing = await Product.findById(req.params.id);
    if (!existing)
      return res.status(404).json({ message: "Product not found" });

    if (existing.imagePublicId)
      await cloudinary.uploader.destroy(existing.imagePublicId);

    await Product.findByIdAndDelete(req.params.id);
    res.json({ message: "🗑️ Product deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
