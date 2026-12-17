const names = [..."万筒条"].flatMap(s => [..."一二三四五六七八九"].map(n => n+s)).concat(["东风","南风","西风","北风","红中","发财","白板"]);
export function name(tile) { return names[tile] || ''; }
