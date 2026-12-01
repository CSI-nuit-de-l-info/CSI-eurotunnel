export const deviceId = 'OG-2046-01';
export const historyLimit = 24;
export const freshnessWindow = weather => weather === 'storm' ? 6 : 10;
export const intervals = [2, 5, 10];
export const modes = {
  performance: { label: 'Performance', sampleEvery: 2, idleCost: 2, sampleCost: 5, reportCost: 8, reportEvery: 2 },
  economy: { label: 'Économie', sampleEvery: 5, idleCost: 1, sampleCost: 3, reportCost: 5, reportEvery: 5 },
};
const epoch = Date.parse('2046-12-03T08:12:00Z');

export function timestamp(minute) {
  return new Date(epoch + minute * 60000).toISOString();
}

export function initialDevice() {
  const baseline = { taken: 0, turbidity: 4, weather: 'calm', weatherSince: 0, received: 0 };
  return {
    minute: 0, battery: 1000, mode: 'performance', reportEvery: 2,
    weather: 'calm', weatherSince: 0, connected: true,
    sampleAt: 2, reportAt: 2, onboard: baseline, history: [baseline],
  };
}

function advance(state) {
  const minute = state.minute + 1;
  const mode = modes[state.mode];
  const solar = state.weather === 'calm' ? 2 : 0;
  let battery = Math.min(1000, Math.max(0, state.battery + solar - (state.battery ? mode.idleCost : 0)));
  let { sampleAt, reportAt, onboard, history } = state;
  if (minute >= sampleAt) {
    sampleAt = minute + mode.sampleEvery;
    if (battery >= mode.sampleCost) {
      battery -= mode.sampleCost;
      const stormMinutes = minute - state.weatherSince;
      const turbidity = state.weather === 'storm' ? 4 + Math.min(24, 6 + stormMinutes * 3) : 4;
      onboard = { taken: minute, turbidity, weather: state.weather, weatherSince: state.weatherSince };
    }
  }
  if (minute >= reportAt) {
    reportAt = minute + state.reportEvery;
    if (state.connected && battery >= mode.reportCost && onboard.taken !== history.at(-1)?.taken) {
      battery -= mode.reportCost;
      history = [...history.slice(1 - historyLimit), { ...onboard, received: minute }];
    }
  }
  return { ...state, minute, battery, sampleAt, reportAt, onboard, history };
}

export function deviceReducer(state, action) {
  switch (action.type) {
    case 'tick': return advance(state);
    case 'reset': return initialDevice();
    case 'mode': {
      if (!Object.hasOwn(modes, action.value) || state.mode === action.value) return state;
      const mode = modes[action.value];
      return { ...state, mode: action.value, reportEvery: mode.reportEvery,
        sampleAt: state.minute + mode.sampleEvery, reportAt: state.minute + mode.reportEvery };
    }
    case 'interval':
      return intervals.includes(action.value) && action.value !== state.reportEvery
        ? { ...state, reportEvery: action.value, reportAt: state.minute + action.value } : state;
    case 'weather':
      return ['calm', 'storm'].includes(action.value) && action.value !== state.weather
        ? { ...state, weather: action.value, weatherSince: state.minute } : state;
    case 'connection':
      return typeof action.value === 'boolean' ? { ...state, connected: action.value } : state;
    default: return state;
  }
}

export function deviceStatus(state) {
  const reading = state.history.at(-1);
  const age = state.minute - reading.taken;
  const alerts = [];
  if (!state.connected) alerts.push('Liaison coupée : aucune nouvelle lecture reçue.');
  const freshFor = freshnessWindow(state.weather);
  const sameWeather = reading.weather === state.weather && reading.weatherSince === state.weatherSince;
  if (age >= freshFor) alerts.push('Mesure ancienne : seuil de ' + freshFor + ' min atteint.');
  if (!sameWeather) {
    alerts.push('La dernière lecture date d’avant le changement de météo.');
  }
  if (state.battery <= 150) alerts.push('Batterie faible : les opérations peuvent être suspendues.');
  return { reading, age, alerts, recent: age < freshFor && sameWeather, freshFor };
}
