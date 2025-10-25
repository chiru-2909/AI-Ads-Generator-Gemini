"use client"
import { useAuthContext } from "@/app/provider";
import { db } from "@/configs/firebaseConfig";
import { collection, onSnapshot, query, where, deleteDoc, doc } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Download, Loader2Icon, LoaderCircle, Play, Sparkles, Trash2, AlertTriangle } from "lucide-react";
import axios from "axios";

export type PreviewProduct = {
  id: string;
  finalProductImageUrl: string;
  productImageUrl: string;
  status: 'pending' | 'completed' | 'failed' | 'processing';
  description: string;
  size: string;
  imageToVideoStatus: 'pending' | 'completed' | 'failed' | 'processing';
  videoUrl: string;
  createdAt: any; // Firestore Timestamp
  error?: string;
};

function PreviewResult() {
  const { user } = useAuthContext();
  const [productList, setProductList] = useState<PreviewProduct[]>([]);
  const [generatingVideoId, setGeneratingVideoId] = useState<string | null>(null);

  useEffect(() => {
    if (user === undefined) return; // Wait until auth state is determined
    
    if (!user?.email) {
        setProductList([]); // Clear list if user logs out
        return;
    };
    
    const q = query(
      collection(db, "generations"),
      where("userEmail", "==", user.email)
    );

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const results: PreviewProduct[] = [];
      querySnapshot.forEach((doc) => {
        results.push({ id: doc.id, ...doc.data() } as PreviewProduct);
      });

      // Sort client-side to avoid needing a composite index in Firestore
      results.sort((a, b) => {
        const timeA = a.createdAt?.toMillis() || 0;
        const timeB = b.createdAt?.toMillis() || 0;
        return timeB - timeA;
      });

      setProductList(results);
    });

    return () => unsubscribe();
  }, [user]);

  const DownloadImage=async(imageUrl:string)=>{
    if (!imageUrl) {
        alert("Image not available for download.");
        return;
    }
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const blobUrl=window.URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href=blobUrl;
      a.setAttribute('download',`ai-ad-${Date.now()}.png`);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error('Download failed:', error);
      alert('Download failed. Please try again.');
    }
  }
  
  const GenerateVideo=async(config:PreviewProduct)=>{
    if (!config.finalProductImageUrl) {
        alert("Please generate an image first.");
        return;
    }
    setGeneratingVideoId(config.id);
    try {
      await axios.post('/api/generate-product-video',{
        docId:config.id
      });
    } catch (error) {
      console.error('Video generation error:', error);
      alert('Failed to generate video. Please try again.');
    } finally {
      setGeneratingVideoId(null);
    }
  }

  const deleteResult = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this ad?")) {
        try {
            await deleteDoc(doc(db, "generations", id));
        } catch (error) {
            console.error("Error deleting document: ", error);
            alert("Failed to delete ad.");
        }
    }
  };

  const renderProductCard = (product: PreviewProduct) => {
    if (product.status === 'failed') {
        return (
             <div className="flex flex-col items-center justify-center h-[350px] bg-destructive/10 text-destructive rounded-lg p-4">
                  <AlertTriangle className="h-8 w-8 mb-2" />
                  <h3 className="text-lg font-medium text-center">Generation Failed</h3>
                  <p className="text-sm text-center mt-1">{product.error || "An unknown error occurred."}</p>
                   <Button 
                        variant="destructive" 
                        size="sm" 
                        onClick={() => deleteResult(product.id)}
                        className="mt-4"
                    >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Delete
                    </Button>
            </div>
        )
    }

    if (product.status === 'pending' || product.status === 'processing') {
        return (
            <div className="flex flex-col items-center justify-center h-[350px] bg-muted rounded-lg">
                <Loader2Icon className="animate-spin h-8 w-8 mb-2 text-primary" />
                <h3 className="text-lg font-medium">Generating...</h3>
                <p className="text-sm text-muted-foreground">Please wait while we create your ad</p>
            </div>
        )
    }

    return (
        <div className="border rounded-lg overflow-hidden group relative">
            <div className="relative">
                <Image 
                    src={product.finalProductImageUrl || product.productImageUrl || '/product-image.png'} 
                    alt={product.description || 'Generated product image'} 
                    width={500}
                    height={300}
                    className='w-full h-[250px] object-cover bg-muted'
                    unoptimized // Use this if you are using data URLs or external URLs not in next.config.js
                />
                {product.size && <div className="absolute top-2 right-2 bg-black bg-opacity-50 text-white px-2 py-1 rounded text-xs">
                    {product.size.replace('x', ' : ')}
                </div>}
                <Button 
                    variant="destructive" 
                    size="icon" 
                    onClick={() => deleteResult(product.id)}
                    className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8"
                >
                    <Trash2 className="h-4 w-4" />
                </Button>
            </div>
            
            <div className="p-3">
                <p className="text-sm text-muted-foreground mb-2 truncate">{product.description || 'AI Generated Ad'}</p>
                
                <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                    <Button 
                        variant={'outline'} 
                        size="sm"
                        disabled={!product.finalProductImageUrl}
                        onClick={() => DownloadImage(product.finalProductImageUrl)}
                    >
                        <Download className="h-4 w-4 mr-1" />
                        Download
                    </Button>
                    </div>
                    
                    {product.videoUrl ? (
                        <Button asChild size="sm" variant="secondary">
                        <a href={product.videoUrl} target="_blank" rel="noopener noreferrer">
                            <Play className="h-4 w-4 mr-1" /> View Video
                        </a>
                        </Button>
                    ) : (
                    <Button 
                        disabled={generatingVideoId === product.id || product.imageToVideoStatus === 'processing'}
                        size="sm"
                        onClick={() => GenerateVideo(product)}
                    >
                        {(generatingVideoId === product.id || product.imageToVideoStatus === 'processing') ? (
                        <LoaderCircle className="animate-spin h-4 w-4 mr-1" />
                        ) : (
                        <Play className="h-4 w-4 mr-1" />
                        )}
                        Animate
                    </Button>
                    )}
                </div>
            </div>
        </div>
    )
  }

  return (
    <div className='p-5 rounded-2xl border min-h-[500px]'>
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-bold text-2xl">Generated Results</h2>
      </div>
      
      {productList?.length === 0 ? (
        <div className="text-center py-8 h-full flex flex-col justify-center items-center">
          <div className="text-muted-foreground mb-4">
            <Sparkles className="h-12 w-12 mx-auto mb-4" />
            <p className="font-bold">No generated ads yet.</p>
            <p className="text-sm">Upload an image and click "Generate" to create your first AI ad!</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {productList.map((product) => (
            <div key={product.id}>
                {renderProductCard(product)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default PreviewResult;

