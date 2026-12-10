import logoSrc from "@/assets/ecomindsx-logo.png";

interface Props {
  size?: number;
  className?: string;
}

export function EcomindsLogo({ size = 36, className = "" }: Props) {
  return (
    <img
      src={logoSrc}
      width={size}
      height={size}
      alt="EcomindsX logo"
      className={className}
      style={{ objectFit: "contain" }}
    />
  );
}
