import { useEffect, useReducer, useRef, useState } from 'react';
import { readStorage, saveStorage } from '../../museum.js';
import { canVisit, missionKey, missionProgress, missionReducer, restoreMission } from './missionState.js';

function moveTo(id) {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'start' });
}

export function useMission(hideStoredProgress = false, writePermission) {
  const [state, dispatch] = useReducer(missionReducer, null,
    () => restoreMission(hideStoredProgress ? null : readStorage(missionKey, null)));
  const [active, setActive] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const navigation = useRef(null);

  useEffect(() => {
    if (!writePermission || writePermission.current()) setSaveError(!saveStorage(missionKey, state));
  }, [state, writePermission]);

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

  function deactivate() {
    navigation.current = null;
    setActive(false);
  }

  return { state, active, saveError, progress: missionProgress(state), visit, exit, reset, dispatch, deactivate };
}
