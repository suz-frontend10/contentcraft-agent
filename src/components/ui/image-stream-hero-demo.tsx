import { ImageStreamHero, type StreamImage } from "@/components/ui/image-stream-hero";

export const INSTAGRAM_CREATOR_STREAM_IMAGES: StreamImage[] = [
  {
    src: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=600&q=80",
    alt: "Minimalist fashion editorial lookbook shoot",
  },
  {
    src: "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80",
    alt: "Clean beauty and skincare creator flatlay",
  },
  {
    src: "https://images.unsplash.com/photo-1508974239320-0a029497e820?auto=format&fit=crop&w=600&q=80",
    alt: "Automotive motion photography for Instagram Reels",
  },
  {
    src: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=600&q=80",
    alt: "Cosmetics and beauty campaign still",
  },
  {
    src: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=600&q=80",
    alt: "Consumer tech product showcase photography",
  },
  {
    src: "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=600&q=80",
    alt: "Architectural home and lifestyle editorial",
  },
  {
    src: "https://images.unsplash.com/photo-1523293182086-7651a899d37f?auto=format&fit=crop&w=600&q=80",
    alt: "Luxury fragrance and accessories carousel frame",
  },
  {
    src: "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=600&q=80",
    alt: "Fitness and athleisure creator campaign",
  },
  {
    src: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=600&q=80",
    alt: "Creator audio and music performance frame",
  },
  {
    src: "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=600&q=80",
    alt: "Urban architecture travel story frame",
  },
];

export default function ImageStreamHeroDemo() {
  return (
    <ImageStreamHero
      images={INSTAGRAM_CREATOR_STREAM_IMAGES}
      className="h-[560px] w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090B]"
    >
      <div className="relative z-10 flex h-full flex-col items-center justify-between py-12 text-center bg-gradient-to-b from-white/85 via-white/70 to-white/90 dark:from-[#09090B]/85 dark:via-[#09090B]/70 dark:to-[#09090B]/90">
        <div className="px-6">
          <h1 className="text-balance text-4xl font-medium tracking-tight text-zinc-950 dark:text-white sm:text-5xl">
            Your work,
            <br />
            front and centre.
          </h1>
        </div>
        <p className="max-w-md text-balance px-6 text-sm text-zinc-600 dark:text-zinc-400">
          A hero that leads with creator imagery instead of describing it.
        </p>
      </div>
    </ImageStreamHero>
  );
}
