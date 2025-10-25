import { db } from "@/configs/firebaseConfig";
import { doc, updateDoc } from "firebase/firestore";
import { NextRequest, NextResponse } from "next/server";

// This is a mock ImageKit upload function. In a real application, you would
// integrate the ImageKit SDK to upload the generated base64 image.
async function uploadToImageKit(base64Image: string): Promise<{ url: string, fileId: string }> {
    // For demonstration, we'll return a data URL which can be displayed directly.
    console.log("Mocking ImageKit upload...");
    const url = `data:image/png;base64,${base64Image}`;
    return Promise.resolve({ url, fileId: `mock-${Date.now()}` });
}

export async function POST(req: NextRequest) {
    const payload = await req.json();
    const { base64File, description, size, docId } = payload;

    const geminiKey = process.env.GEMINI_KEY;

    // Immediately fail if the API key is not configured on the server
    if (!geminiKey || geminiKey.includes('your')) {
        await updateDoc(doc(db, "generations", docId), {
            status: 'failed',
            error: 'GEMINI_KEY is not configured on the server.',
        });
        return NextResponse.json({ error: "API key not configured." }, { status: 500 });
    }

    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${geminiKey}`;

    const PROMPT = `Based on the uploaded product image and the description "${description}", generate a professional, vibrant, and eye-catching advertisement image. The final ad should be in a size appropriate for ${size}. Also, create a short, creative prompt for generating an engaging video ad for this product. Return ONLY a valid JSON object with "textToImage" and "imageToVideo" keys.`;
    
    // First API Call: Get structured text (prompts)
    const textGenBody = {
        contents: [{
            parts: [
                { text: PROMPT },
                { inlineData: { mimeType: "image/png", data: base64File } }
            ]
        }],
        generationConfig: {
            responseMimeType: "application/json",
            responseSchema: {
                type: "OBJECT",
                properties: {
                    "textToImage": { "type": "STRING" },
                    "imageToVideo": { "type": "STRING" }
                }
            }
        }
    };
    
    try {
        await updateDoc(doc(db, "generations", docId), { status: 'processing' });

        // Step 1: Generate the prompts for image and video
        const textResponse = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(textGenBody)
        });

        if (!textResponse.ok) {
            const error = await textResponse.json();
            console.error('Gemini Text Gen Error:', error);
            throw new Error(`Gemini text generation failed: ${error.error?.message || textResponse.statusText}`);
        }

        const textResult = await textResponse.json();
        const jsonText = textResult.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!jsonText) throw new Error("Invalid text response from Gemini API.");

        const { textToImage, imageToVideo } = JSON.parse(jsonText);

        // Step 2: Generate the actual image using the prompt from Step 1
        const imageGenBody = {
            contents: [{ parts: [{ text: `Generate an image based on this description: ${textToImage}` }] }],
            generationConfig: { responseModalities: ['IMAGE'] }
        };

        const imageGenResponse = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(imageGenBody)
        });

        if (!imageGenResponse.ok) {
            const error = await imageGenResponse.json();
            console.error('Gemini Image Gen Error:', error);
            throw new Error(`Gemini image generation failed: ${error.error?.message || imageGenResponse.statusText}`);
        }

        const imageResult = await imageGenResponse.json();
        const generatedImageBase64 = imageResult?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;

        if (!generatedImageBase64) {
             throw new Error("No image data found in Gemini response.");
        }

        // Step 3: "Upload" the generated image to get a URL
        const uploadResult = await uploadToImageKit(generatedImageBase64);

        // Step 4: Update Firestore with the final results
        await updateDoc(doc(db, "generations", docId), {
            finalProductImageUrl: uploadResult.url,
            status: 'completed',
            imageToVideoPrompt: imageToVideo
        });

        return NextResponse.json({ success: true, imageUrl: uploadResult.url });

    } catch (error: any) {
        console.error("Error in generation process:", error);
        await updateDoc(doc(db, "generations", docId), {
            status: 'failed',
            error: error.message || 'An unknown error occurred during generation.',
        });
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

