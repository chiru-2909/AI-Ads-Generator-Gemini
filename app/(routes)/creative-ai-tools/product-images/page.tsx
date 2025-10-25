"use client"
import React, { useEffect, useState } from "react";
import FormInput from "../_components/Forminput";
import PreviewResult from "../_components/PreviewResult";
import axios from "axios";
import { useAuthContext } from "@/app/provider";
import { useRouter } from "next/navigation";
import { db } from "@/configs/firebaseConfig";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";

type FormData={
    file?:File|undefined,
    description:string,
    size:string,
    imageUrl?:string,
    avatar?:string
}

// Function to convert file to base64
const toBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = error => reject(error);
});

function ProductImages({title, enableAvatar}:any){
    
    const [formData,setFormData] = useState<FormData>();
    const [loading,setLoading] = useState(false);
    const { user} = useAuthContext();
    const router = useRouter();
    
    useEffect(() => {
        if (user === undefined) return;
        if (!user) {
          router.push('/login');
        }
    }, [user, router]);


    const onHandleInputChange=(field:string,value:string)=>{
        setFormData((prev:any) =>(
            {
                ...prev,
                [field]:value
            }
        ))
    }

    const OnGenerate=async()=>{
        if(!formData?.file && !formData?.imageUrl){
            alert('Please upload a product image or select a sample.');
            return;
        }
        if (!user?.email) {
            alert("You must be logged in to generate an ad.");
            return;
        }
        
        setLoading(true);

        const docRef = await addDoc(collection(db, "generations"), {
            userEmail: user.email,
            description: formData.description || 'AI Generated Ad',
            size: formData.size || '1024x1024',
            productImageUrl: formData.imageUrl || (formData.file ? URL.createObjectURL(formData.file) : ''),
            status: 'pending',
            createdAt: serverTimestamp(),
            imageToVideoStatus: 'pending'
        });

        try {
            let base64File;
            if (formData.file) {
                base64File = await toBase64(formData.file);
            } else if (formData.imageUrl) {
                const response = await fetch(formData.imageUrl);
                const blob = await response.blob();
                const file = new File([blob], 'product.png', { type: blob.type });
                base64File = await toBase64(file);
            }
            
            await axios.post('/api/generate-product-image', {
                base64File,
                description: formData.description ?? '',
                size: formData.size ?? '1024x1024',
                userEmail: user.email,
                avatar: formData.avatar ?? '',
                docId: docRef.id
            });
            
        } catch (error) {
            console.error('Generation API call error:', error);
            alert('Failed to generate image. Please check the console for details.');
        } finally {
            setLoading(false);
        }
    }

    if (user === undefined) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
            </div>
        );
    }

    return(
        <div>
            <h2 className="font-bold text-2xl mb-3">{title?title:'AI Product Image Generator'}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                    <FormInput onHandleInputChange={(field:string,value:string)=>onHandleInputChange(field,value)}
                        OnGenerate={OnGenerate}
                        loading={loading}
                        enableAvatar={enableAvatar}
                        />
                </div>
                <div className="md:col-span-2">
                    <PreviewResult/>
                </div>
            </div>
        </div>
    )
}

export default ProductImages

