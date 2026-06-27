"use client";

import type { ReactNode, UIEvent } from "react";
import { useEffect, useRef, useState } from "react";

interface HorizontalScrollFrameProps {
    children: ReactNode;
}

export function HorizontalScrollFrame({ children }: HorizontalScrollFrameProps) {
    const floatingScrollRef = useRef<HTMLDivElement | null>(null);
    const contentScrollRef = useRef<HTMLDivElement | null>(null);
    const syncingRef = useRef<"floating" | "content" | null>(null);
    const [scrollWidth, setScrollWidth] = useState(0);

    useEffect(() => {
        const content = contentScrollRef.current;
        if (!content) return;

        const updateScrollWidth = () => {
            setScrollWidth(content.scrollWidth);
        };

        updateScrollWidth();

        const resizeObserver = new ResizeObserver(updateScrollWidth);
        resizeObserver.observe(content);

        if (content.firstElementChild) {
            resizeObserver.observe(content.firstElementChild);
        }

        window.addEventListener("resize", updateScrollWidth);

        return () => {
            resizeObserver.disconnect();
            window.removeEventListener("resize", updateScrollWidth);
        };
    }, [children]);

    function syncScroll(source: "floating" | "content", event: UIEvent<HTMLDivElement>) {
        const floatingScroll = floatingScrollRef.current;
        const contentScroll = contentScrollRef.current;

        if (!floatingScroll || !contentScroll || syncingRef.current === source) {
            return;
        }

        syncingRef.current = source;
        const nextLeft = event.currentTarget.scrollLeft;

        if (source === "floating") {
            contentScroll.scrollLeft = nextLeft;
        } else {
            floatingScroll.scrollLeft = nextLeft;
        }

        window.requestAnimationFrame(() => {
            syncingRef.current = null;
        });
    }

    return (
        <div className="relative pb-10">
            <div className="fixed bottom-4 left-1/2 z-40 w-[min(90vw,108rem)] -translate-x-1/2 px-4 py-2">
                <div
                    ref={floatingScrollRef}
                    className="h-4 overflow-x-auto overflow-y-hidden"
                    aria-label="Floating horizontal table scroll"
                    onScroll={(event) => syncScroll("floating", event)}
                >
                    <div style={{ width: scrollWidth, minWidth: "100%", height: 1 }} />
                </div>
            </div>
            <div
                ref={contentScrollRef}
                className="overflow-x-hidden"
                onScroll={(event) => syncScroll("content", event)}
            >
                {children}
            </div>
        </div>
    );
}
