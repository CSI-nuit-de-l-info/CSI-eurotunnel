import { useEffect, useReducer, useRef, useState } from 'react';
import { readStorage, saveStorage } from '../../museum.js';
import { canVisit, missionKey, missionProgress, missionReducer, restoreMission } from './missionState.js';

function moveTo(id) {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'start' });
}

export function useMission() {
  const [state, dispatch] = useReducer(missionReducer, null, () => restoreMission(readStorage(missionKey, null)));
  const [active, setActive] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const navigation = useRef(null);

  useEffect(() => {
    setSaveError(!saveStorage(missionKey, state));
  }, [state]);

  useEffect(() => {
    if (navigation.current) {
      moveTo(navigation.current);
      navigation.current = null;
    }
  });

  function visit(stage) {
    if (!canVisit(state, stage)) return;
    navigation.current = stage;
    setActive(true);
    dispatch({ type: 'visit', stage });
  }

  function exit(target = 'hero-title') {
    navigation.current = target;
    setActive(false);
  }

  function reset() {
    navigation.current = 'namib';
    dispatch({ type: 'reset' });
  }

  return { state, active, saveError, progress: missionProgress(state), visit, exit, reset, dispatch };
}
