import { db } from "@/configs/firebaseConfig";
import { updateDoc, doc } from "firebase/firestore";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req:NextRequest){
    const { docId } = await req.json();
    if (!docId) {
        return NextResponse.json({ error: 'docId is required.'}, { status: 400 });
    }

    try {
        console.log('Video generation request received:', { docId });
        
        // Mark video generation as processing in Firestore
        await updateDoc(doc(db, "generations", docId), {
            imageToVideoStatus: 'processing'
        });

        // NOTE: As there is no free, instantaneous text-to-video model available via a simple API call
        // like the image one, we will simulate the video generation process.
        // The prompt from Gemini (`imageToVideoPrompt`) would be used here with a real video API.

        // Simulate a delay for the "video generation" process
        await new Promise(resolve => setTimeout(resolve, 5000));

        // Use a publicly accessible, stable mock video URL for demonstration
        const mockVideoUrl = `https://sample-videos.com/video123/mp4/720/big_buck_bunny_720p_1mb.mp4`;
        
        // Update Firestore with the mock video URL and completed status
        await updateDoc(doc(db, "generations", docId), {
            videoUrl: mockVideoUrl,
            imageToVideoStatus: 'completed'
        });
        
        console.log('Mock video URL returned and saved:', mockVideoUrl);
        
        return NextResponse.json({ success: true, videoUrl: mockVideoUrl });

    } catch (error: any) {
        console.error('Video generation process error:', error);
        // Update Firestore with failure status if an error occurs
        await updateDoc(doc(db, "generations", docId), {
            imageToVideoStatus: 'failed',
            error: 'Video generation process failed.'
        });
        return NextResponse.json({ error: 'Video generation failed' }, { status: 500 });
    }
}

