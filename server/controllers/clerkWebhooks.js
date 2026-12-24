import User from "../models/User.js";
import { Webhook } from "svix";
import connectDB from "../configs/db.js";

const clerkWebhooks = async (req, res) => {
    try {
        await connectDB();

        const whook = new Webhook(process.env.CLERK_WEBHOOK_SECRET);

        const headers = {
            "svix-id": req.headers["svix-id"],
            "svix-timestamp": req.headers["svix-timestamp"],
            "svix-signature": req.headers["svix-signature"],
        };

        // req.body Buffer hai (express.raw ki wajah se), isliye utf8 string mein convert karein
        const payload = Buffer.isBuffer(req.body)
            ? req.body.toString("utf8")
            : JSON.stringify(req.body);

        const evt = await whook.verify(payload, headers);
        const { data, type } = evt;

        switch (type) {
            case "user.created": {
                const userData = {
                    _id: data.id,
                    email: data.email_addresses[0].email_address,
                    username: `${data.first_name || ""} ${data.last_name || ""}`.trim(),
                    image: data.image_url,
                };
                await User.create(userData);
                break;
            }

            case "user.updated": {
                const userData = {
                    _id: data.id,
                    email: data.email_addresses[0].email_address,
                    username: `${data.first_name || ""} ${data.last_name || ""}`.trim(),
                    image: data.image_url,
                };
                await User.findByIdAndUpdate(data.id, userData);
                break;
            }

            case "user.deleted": {
                await User.findByIdAndDelete(data.id);
                break;
            }

            default:
                break;
        }

        res.status(200).json({ success: true, message: "Webhook Received" });

    } catch (error) {
        console.log("Webhook Error:", error.message);
        res.status(400).json({ success: false, message: error.message });
    }
};

export default clerkWebhooks;
