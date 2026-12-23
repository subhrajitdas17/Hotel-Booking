import mongoose from "mongoose";

const connectDB = async () => {
    try {
        const mongoURI = process.env.MONGODB_URI;

        if (!mongoURI) {
            throw new Error("MONGODB_URI is missing");
        }

        await mongoose.connect(mongoURI, {
            dbName: "QuickStay"
        });

        console.log("Database Connected:", mongoose.connection.name);

    } catch (error) {
        console.error("Database Connection Error:", error.message);
    }
};

export default connectDB;