import Image from "next/image";

export function Cover() {
  return (
    <Image
      src="/images/prosti.jpg"
      width={1280}
      height={720}
      alt="«Прости». Дети Апофеоза на ЗлатРокФесте 2026"
      loading="eager"
    />
  );
}
