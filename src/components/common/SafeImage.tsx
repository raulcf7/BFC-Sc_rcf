"use client";

import { useState, useEffect } from 'react';

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
    fallbackSrc?: string | string[];
}

export function SafeImage({ src, fallbackSrc, alt, className, ...props }: SafeImageProps) {
    const [imgSrc, setImgSrc] = useState(src);
    const [fallbackIndex, setFallbackIndex] = useState(0);
    const fallbackSources = Array.isArray(fallbackSrc) ? fallbackSrc.filter(Boolean) : fallbackSrc ? [fallbackSrc] : [];

    useEffect(() => {
        setImgSrc(src);
        setFallbackIndex(0);
    }, [src]);

    const handleError = () => {
        if (fallbackIndex < fallbackSources.length) {
            setImgSrc(fallbackSources[fallbackIndex]);
            setFallbackIndex((current) => current + 1);
        }
    };

    return (
        <img
            src={imgSrc}
            alt={alt}
            className={className}
            onError={handleError}
            {...props}
        />
    );
}
