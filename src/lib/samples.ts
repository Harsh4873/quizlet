import type { DeckCard } from './deck-text';

const list = (text: string): DeckCard[] =>
  text.trim().split('\n').map((line) => {
    const [front, back] = line.split(' | ');
    return { front: front.trim(), back: back.trim() };
  });

/** Small decks to try the app with. */
export const SAMPLE_DECKS: { title: string; cards: DeckCard[] }[] = [
  {
    title: 'Spanish verbs',
    cards: list(`
hablar | to speak
comer | to eat
vivir | to live
tener | to have
hacer | to do, to make
ir | to go
venir | to come
poder | to be able to
querer | to want
decir | to say, to tell
saber | to know (a fact)
conocer | to know (a person or place)
ver | to see
dar | to give
salir | to leave, to go out
poner | to put
pensar | to think
encontrar | to find
pedir | to ask for
dormir | to sleep`),
  },
  {
    title: 'Country capitals',
    cards: list(`
Argentina | Buenos Aires
Australia | Canberra
Brazil | Brasília
Canada | Ottawa
Chile | Santiago
Egypt | Cairo
Ghana | Accra
Ireland | Dublin
Kenya | Nairobi
Morocco | Rabat
New Zealand | Wellington
Norway | Oslo
Pakistan | Islamabad
Peru | Lima
Poland | Warsaw
South Korea | Seoul
Sweden | Stockholm
Thailand | Bangkok
Türkiye | Ankara
Vietnam | Hanoi`),
  },
  {
    title: 'Parts of a cell',
    cards: list(`
Nucleus | Holds the DNA and controls what the cell makes
Mitochondria | Release energy from food and store it as ATP
Ribosome | Builds proteins from amino acids
Cell membrane | Controls what enters and leaves the cell
Cytoplasm | Fills the cell and holds the organelles
Rough endoplasmic reticulum | Has ribosomes on it, and folds and moves new proteins
Smooth endoplasmic reticulum | Makes lipids and breaks down some toxins
Golgi apparatus | Sorts, packs and ships proteins and lipids
Lysosome | Breaks down waste and worn-out parts with enzymes
Vacuole | Stores water, food or waste, and is large in plant cells
Chloroplast | Makes sugar from sunlight, in plants and algae
Cell wall | Stiff outer layer of plant cells, outside the membrane
Cytoskeleton | Protein fibers that hold the cell’s shape
Nucleolus | Makes ribosome parts inside the nucleus`),
  },
];
