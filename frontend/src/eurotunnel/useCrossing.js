import { useEffect, useReducer, useState } from 'react';
import { readStorage, saveStorage } from '../../museum.js';
import { crossingKey, crossingReducer, crossingView, restoreCrossing } from './crossing.js';

export function useCrossing() {
  const [state, dispatch] = useReducer(crossingReducer, null,
    () => restoreCrossing(readStorage(crossingKey, null)));
  const [now, setNow] = useState(Date.now);
  useEffect(() => { saveStorage(crossingKey, state); }, [state]);
  useEffect(() => {
    if (state.status !== 'running') return;
    const update = () => {
      const now = Date.now();
      setNow(now);
      dispatch({ type: 'tick', now });
    };
    update();
    const timer = setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [state.status, state.id]);
  return { state, view: crossingView(state, now), dispatch };
}
