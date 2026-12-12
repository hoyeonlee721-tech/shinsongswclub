import { latLonToWorld } from './KoreaProjection.js';

export const KOREA_CITIES = [
  // South Korea
  { id: 'seoul', name: '서울', lat: 37.5665, lon: 126.978, pop: 9.4, region: 'south', petition: 96, hasStation: false },
  { id: 'incheon', name: '인천(송도)', lat: 37.394, lon: 126.652, pop: 3.0, region: 'south', petition: 88, hasStation: false },
  { id: 'suwon', name: '수원', lat: 37.2636, lon: 127.0286, pop: 1.2, region: 'south', petition: 76, hasStation: false },
  { id: 'chuncheon', name: '춘천', lat: 37.8813, lon: 127.7298, pop: 0.29, region: 'south', petition: 64, hasStation: false },
  { id: 'wonju', name: '원주', lat: 37.3422, lon: 127.9202, pop: 0.36, region: 'south', petition: 62, hasStation: false },
  { id: 'gangneung', name: '강릉', lat: 37.7519, lon: 128.8761, pop: 0.21, region: 'south', petition: 72, hasStation: false },
  { id: 'cheonan', name: '천안·아산', lat: 36.8151, lon: 127.1139, pop: 1.0, region: 'south', petition: 74, hasStation: false },
  { id: 'cheongju', name: '청주', lat: 36.6424, lon: 127.489, pop: 0.85, region: 'south', petition: 71, hasStation: false },
  { id: 'daejeon', name: '대전', lat: 36.3504, lon: 127.3845, pop: 1.45, region: 'south', petition: 89, hasStation: false },
  { id: 'jeonju', name: '전주', lat: 35.8242, lon: 127.148, pop: 0.65, region: 'south', petition: 73, hasStation: false },
  { id: 'gwangju', name: '광주', lat: 35.1595, lon: 126.8526, pop: 1.43, region: 'south', petition: 86, hasStation: false },
  { id: 'mokpo', name: '목포', lat: 34.8118, lon: 126.3922, pop: 0.22, region: 'south', petition: 58, hasStation: false },
  { id: 'yeosu', name: '여수', lat: 34.7604, lon: 127.6622, pop: 0.27, region: 'south', petition: 61, hasStation: false },
  { id: 'daegu', name: '대구', lat: 35.8714, lon: 128.6014, pop: 2.37, region: 'south', petition: 91, hasStation: false },
  { id: 'pohang', name: '포항', lat: 36.019, lon: 129.3435, pop: 0.5, region: 'south', petition: 65, hasStation: false },
  { id: 'ulsan', name: '울산', lat: 35.5384, lon: 129.3114, pop: 1.1, region: 'south', petition: 77, hasStation: false },
  { id: 'changwon', name: '창원', lat: 35.228, lon: 128.6811, pop: 1.01, region: 'south', petition: 75, hasStation: false },
  { id: 'busan', name: '부산', lat: 35.1796, lon: 129.0756, pop: 3.3, region: 'south', petition: 95, hasStation: false },
  { id: 'jeju', name: '제주', lat: 33.4996, lon: 126.5312, pop: 0.68, region: 'south', petition: 68, hasStation: false },

  // North Korea (unlocked in 무한 모드)
  { id: 'kaesong', name: '개성', lat: 37.9704, lon: 126.554, pop: 0.31, region: 'north', petition: 64, hasStation: false },
  { id: 'pyongyang', name: '평양', lat: 39.0392, lon: 125.7625, pop: 3.1, region: 'north', petition: 94, hasStation: false },
  { id: 'nampo', name: '남포', lat: 38.7375, lon: 125.4078, pop: 0.46, region: 'north', petition: 58, hasStation: false },
  { id: 'wonsan', name: '원산', lat: 39.1528, lon: 127.4436, pop: 0.36, region: 'north', petition: 63, hasStation: false },
  { id: 'hamhung', name: '함흥', lat: 39.9183, lon: 127.5364, pop: 0.77, region: 'north', petition: 71, hasStation: false },
  { id: 'sinuiju', name: '신의주', lat: 40.1006, lon: 124.3981, pop: 0.36, region: 'north', petition: 67, hasStation: false },
  { id: 'chongjin', name: '청진', lat: 41.7956, lon: 129.7758, pop: 0.67, region: 'north', petition: 69, hasStation: false },
].map((city) => {
  const pos = latLonToWorld(city.lat, city.lon);
  return {
    ...city,
    x: pos.x,
    z: pos.z,
  };
});

export function computePublicSentiment(cities, infiniteMode = false) {
  const active = infiniteMode ? cities : cities.filter((c) => c.region === 'south');
  if (active.length === 0) return 50;

  let weightedSum = 0;
  let totalWeight = 0;
  for (const c of active) {
    const w = Math.sqrt(c.pop);
    const satisfaction = c.hasStation ? 92 : Math.max(12, 100 - c.petition * 0.75);
    weightedSum += satisfaction * w;
    totalWeight += w;
  }
  return Math.round(weightedSum / Math.max(0.001, totalWeight));
}
