import { useEffect, useState } from 'react';

// useState that persists to localStorage (per-user keys are built by the caller).
export default function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      window.alert('Storage is full. Delete some photos to save new data.');
    }
  }, [key, value]);

  return [value, setValue];
}
