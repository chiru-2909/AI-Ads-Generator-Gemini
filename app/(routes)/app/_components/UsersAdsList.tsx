"use client"
import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { useAuthContext } from "@/app/provider";
import { db } from "@/configs/firebaseConfig";
import { query, collection, where, onSnapshot } from "firebase/firestore";
import { PreviewProduct } from "../../creative-ai-tools/_components/PreviewResult";
import Link from "next/link";
import { Loader2Icon, Megaphone, Play } from "lucide-react";

function UsersAdsList(){
    const [adsList,setAdsList] = useState<PreviewProduct[]>([]);
    const [loading, setLoading] = useState(true);
    const { user } = useAuthContext();
    
    useEffect(() => {
        if (user === undefined) return;

        if (!user?.email) {
            setAdsList([]);
            setLoading(false);
            return;
        }

        const q = query(
          collection(db, "generations"),
          where("userEmail", "==", user.email)
        );
    
        const unSub = onSnapshot(q, (querySnapshot) => {
          const matchedDocs: PreviewProduct[] = [];
          querySnapshot.forEach((doc) => {
            const data = doc.data();
            if (data.status === 'completed') {
                 matchedDocs.push({ id: doc.id, ...data } as PreviewProduct);
            }
          });
          
          matchedDocs.sort((a, b) => {
              const timeA = a.createdAt?.toMillis() || 0;
              const timeB = b.createdAt?.toMillis() || 0;
              return timeB - timeA;
          });

          setAdsList(matchedDocs);
          setLoading(false);
        }, (error) => {
            console.error("Snapshot listener error:", error);
            setLoading(false);
        });
    
        return () => unSub();
      }, [user]);
    
    if (loading || user === undefined) {
        return (
             <div className="mt-5">
                <h2 className="font-bold text-2xl mb-2">My Ads</h2>
                 <div className="flex justify-center items-center mt-6">
                    <Loader2Icon className="animate-spin h-8 w-8 text-primary" />
                 </div>
             </div>
        )
    }

    return(
        <div>
            <h2 className="font-bold text-2xl mb-2 mt-5">My Ads</h2>
            {adsList?.length === 0 ? (
                <div className="p-5 border-dashed border-2 rounded-2xl flex flex-col items-center justify-center mt-6 gap-3">
                    <Megaphone className="w-20 h-20 text-muted-foreground" />
                    <h2 className="text-xl">You don't have any ads created</h2>
                    <Link href={'/creative-ai-tools/product-images'}>
                      <Button>Create New Ad</Button>
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5 mt-6">   
                    {adsList.map((ad, index) => (
                        <div key={index} className="border rounded-lg overflow-hidden group">
                            <a href={ad.finalProductImageUrl} target="_blank" rel="noopener noreferrer">
                                <Image
                                    src={ad.finalProductImageUrl}
                                    alt={ad.description || 'Generated Ad'}
                                    width={400}
                                    height={400}
                                    className="w-full h-[250px] lg:h-[350px] object-cover rounded-t-lg bg-muted"
                                />
                            </a>
                            <div className="flex items-center mt-2 justify-between p-3">
                               <p className="text-sm text-muted-foreground truncate">{ad.description || 'AI Generated Ad'}</p>
                               {ad.videoUrl &&
                                <Button asChild variant="secondary" size="icon">
                                    <a href={ad.videoUrl} target="_blank" rel="noopener noreferrer">
                                        <Play className="h-4 w-4"/>
                                    </a>
                                </Button>
                               }
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

export default UsersAdsList

