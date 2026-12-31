import { useEffect, useState } from 'react';

/** Giá trị sau khi người dùng ngừng gõ `ms`, để không gọi API theo từng phím. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}
