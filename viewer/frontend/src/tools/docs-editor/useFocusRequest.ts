import { useCallback, useEffect, useState } from 'react';

// Focuses, once the page shows the change that was just made, the first of the elements that is there.
export function useFocusRequest() {
  const [request, setRequest] = useState<{ ids: string[] } | null>(null);
  useEffect(() => {
    request?.ids.map((id) => document.getElementById(id)).find((element) => element !== null)?.focus();
  }, [request]);
  return useCallback((...ids: string[]) => setRequest({ ids }), []);
}
