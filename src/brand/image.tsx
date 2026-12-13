import Image from "next/image";
export function BrandImage() {
  return (
    <Image
      src="/assets/cleanbury.webp"
      alt="Cleanbury Professional Cleaning Services"
      width={720}
      height={288}
      loading="eager"
      unoptimized
    />
  );
}
