import { SearchResult } from './search';

export const SECTOR_OPTIONS = [
  { label: 'All Sectors', tokens: [] as string[] },
  { label: 'Automotive & Tech', tokens: ['automotive', 'tech', 'gadgets', 'electronics'] },
  { label: 'Beauty & Skincare', tokens: ['beauty', 'skincare', 'cosmetics', 'botanicals'] },
  { label: 'Fashion & Luxury', tokens: ['fashion', 'couture', 'watches', 'luxury', 'interiors'] },
  { label: 'Travel & Hospitality', tokens: ['travel', 'hospitality', 'architecture'] },
  { label: 'Food, Beverage & Fitness', tokens: ['food', 'beverage', 'fitness', 'wellness'] },
  { label: 'Lifestyle, Gaming & Art', tokens: ['lifestyle', 'gaming', 'art'] },
  { label: 'Audio & Podcasts', tokens: ['audio', 'podcast', 'voiceover', 'regional'] },
  { label: 'Apps & UGC', tokens: ['apps', 'fintech', 'ugc'] },
];

export const LOCALITY_OPTIONS = [
  { label: 'All States & Localities', tokens: [] as string[] },
  { label: 'Karnataka (Bengaluru)', tokens: ['karnataka', 'bengaluru', 'bangalore'] },
  { label: 'Telangana (Hyderabad)', tokens: ['telangana', 'hyderabad'] },
  { label: 'Delhi NCR (New Delhi & Gurugram)', tokens: ['delhi', 'gurugram', 'ncr'] },
  { label: 'Maharashtra (Mumbai)', tokens: ['maharashtra', 'mumbai'] },
  { label: 'Tamil Nadu (Chennai)', tokens: ['tamil nadu', 'chennai'] },
  { label: 'Kerala (Kochi)', tokens: ['kerala', 'kochi'] },
  { label: 'Chandigarh & Punjab', tokens: ['chandigarh', 'punjab'] },
];

export const LANGUAGE_OPTIONS = [
  'All Languages',
  'English',
  'Hindi',
  'Tamil',
  'Telugu',
  'Kannada',
  'Malayalam',
  'Marathi',
  'Punjabi',
];

export function filterPriorityCreators(
  results: SearchResult[],
  criteria: {
    selectedSector: string;
    selectedLocality: string;
    selectedLanguage: string;
  }
): SearchResult[] {
  const { selectedSector, selectedLocality, selectedLanguage } = criteria;
  const sectorObj = SECTOR_OPTIONS.find((s) => s.label === selectedSector);
  const localityObj = LOCALITY_OPTIONS.find((l) => l.label === selectedLocality);

  return results.filter(({ creator }) => {
    if (selectedSector !== 'All Sectors' && sectorObj && sectorObj.tokens.length > 0) {
      const sectorHaystack = `${creator.niche || ''} ${creator.specialization || ''} ${creator.bio || ''} ${(creator.skills || []).join(' ')}`.toLowerCase();
      if (!sectorObj.tokens.some((tok) => sectorHaystack.includes(tok))) return false;
    }

    if (selectedLocality !== 'All States & Localities') {
      const locHaystack = (creator.location || '').toLowerCase();
      if (localityObj && localityObj.tokens.length > 0) {
        if (!localityObj.tokens.some((tok) => locHaystack.includes(tok))) return false;
      } else if (!locHaystack.includes(selectedLocality.toLowerCase())) {
        return false;
      }
    }

    if (selectedLanguage !== 'All Languages') {
      const langLower = selectedLanguage.toLowerCase();
      const declaredLangs = (creator.languages || []).map((l) => l.toLowerCase());
      const skillsAndBio = `${(creator.skills || []).join(' ')} ${creator.bio || ''}`.toLowerCase();
      const matchesLang =
        declaredLangs.some((l) => l === langLower || l.includes(langLower)) ||
        skillsAndBio.includes(langLower);
      if (!matchesLang) return false;
    }

    return true;
  });
}
