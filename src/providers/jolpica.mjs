// Jolpica Ergast-compatible adapter. This module performs no writes or requests on import.
const BASE = 'https://api.jolpi.ca/ergast/f1';

function utc(date, time) {
  if (!time) return null; // A weekend date is not a verified session start time.
  const parsed = new Date(`${date}T${time}`);
  if (Number.isNaN(parsed.getTime())) throw new TypeError('Invalid provider UTC time');
  return parsed.toISOString();
}

function validSeason(year) {
  if (!Number.isInteger(year) || year < 1950 || year > 9999) throw new TypeError('Invalid season');
}

export function parseJolpicaCalendar(payload) {
  const races = payload?.MRData?.RaceTable?.Races;
  if (!Array.isArray(races)) throw new TypeError('Invalid Jolpica calendar response');
  return races.map(race => {
    if (!/^\d{4}$/.test(race.season) || !/^\d+$/.test(race.round) ||
        !race.raceName || !race.Circuit?.circuitId || !race.date) {
      throw new TypeError('Incomplete Jolpica race');
    }
    return {
      provider: 'jolpica',
      // A round is only a provider lookup key. The app assigns its own immutable event ID.
      providerRef: `${race.season}/${race.round}`,
      season: Number(race.season),
      round: Number(race.round),
      name: race.raceName,
      circuitId: race.Circuit.circuitId,
      raceDate: race.date,
      raceStartUtc: utc(race.date, race.time),
      qualifyingStartUtc: race.Qualifying ? utc(race.Qualifying.date, race.Qualifying.time) : null,
      sprintStartUtc: race.Sprint ? utc(race.Sprint.date, race.Sprint.time) : null
    };
  });
}

export function parseJolpicaResult(payload) {
  const races = payload?.MRData?.RaceTable?.Races;
  if (!Array.isArray(races)) throw new TypeError('Invalid Jolpica result response');
  if (races.length === 0) return null;
  if (races.length !== 1 || !Array.isArray(races[0].Results)) throw new TypeError('Unexpected Jolpica result response');
  const race = races[0];
  const topFiveRows = race.Results.filter(row => /^[1-5]$/.test(row.position)).sort((a, b) => Number(a.position) - Number(b.position));
  if (topFiveRows.length !== 5 || topFiveRows.some((row, index) => Number(row.position) !== index + 1 || !row.Driver?.driverId) ||
      new Set(topFiveRows.map(row => row.Driver.driverId)).size !== 5) {
    throw new TypeError('Incomplete or duplicate Jolpica top five');
  }
  return {
    provider: 'jolpica', providerRef: `${race.season}/${race.round}`,
    status: 'provisional', // Jolpica does not attest FIA finality.
    topFive: topFiveRows.map(row => row.Driver.driverId)
  };
}

export function createJolpicaProvider(getJson) {
  if (typeof getJson !== 'function') throw new TypeError('An HTTP JSON client is required');
  return {
    async calendar(year) {
      validSeason(year);
      return parseJolpicaCalendar(await getJson(`${BASE}/${year}.json?limit=100`));
    },
    async result(year, round) {
      validSeason(year);
      if (!Number.isInteger(round) || round < 1) throw new TypeError('Invalid round');
      return parseJolpicaResult(await getJson(`${BASE}/${year}/${round}/results.json?limit=100`));
    }
  };
}
