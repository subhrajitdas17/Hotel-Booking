import User from "../models/User.js";
import { Webhook } from "svix";

const clerkWebhooks = async (req, res) => {
    try {
        // 1. Verify webhook secret
        const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;

        if (!webhookSecret) {
            throw new Error("CLERK_WEBHOOK_SECRET is missing");
        }

        const whook = new Webhook(webhookSecret);

        // 2. Get Svix headers
        const headers = {
            "svix-id": req.headers["svix-id"],
            "svix-timestamp": req.headers["svix-timestamp"],
            "svix-signature": req.headers["svix-signature"],
        };

        // 3. Verify original raw request body
        const payload = req.body.toString("utf8");
        // Verify webhook signature
        whook.verify(payload, headers);

        // Parse verified payload
        const evt = JSON.parse(payload);

        const { data, type } = evt;

        // 4. Handle webhook events
        switch (type) {

            case "user.created":
            case "user.updated": {
                const primaryEmail = data.email_addresses?.find(
                    (email) => email.id === data.primary_email_address_id
                )?.email_address || data.email_addresses?.[0]?.email_address;

                if (!primaryEmail) {
                    return res.status(400).json({
                        success: false,
                        message: "User email not found",
                    });
                }

                const userData = {
                    _id: data.id,
                    username: `${data.first_name || ""} ${data.last_name || ""}`.trim() || "User",
                    email: primaryEmail,
                    image: data.image_url || "",
                };

                await User.findByIdAndUpdate(
                    data.id,
                    { $set: userData },
                    {
                        upsert: true,
                        new: true,
                        runValidators: true,
                        setDefaultsOnInsert: true,
                    }
                );

                break;
            }

            case "user.deleted": {
                await User.findByIdAndDelete(data.id);
                break;
            }

            default:
                console.log("Unhandled Clerk webhook event:", type);
                break;
        }

        return res.status(200).json({
            success: true,
            message: "Webhook received successfully",
        });

    } catch (error) {
        console.error("Clerk Webhook Error:", error);

        const isWebhookVerificationError =
            error.message?.toLowerCase().includes("signature") ||
            error.message?.toLowerCase().includes("timestamp");

        return res.status(isWebhookVerificationError ? 400 : 500).json({
            success: false,
            message: isWebhookVerificationError
                ? "Webhook verification failed"
                : "Internal server error",
        });
    }
};

export default clerkWebhooks;