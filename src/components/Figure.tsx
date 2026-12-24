import { lazy, Suspense } from 'react';
import type { TermCard } from '../model';

/** State diagrams for the course decks. Most people never open one, so they load on demand. */
const ExamFigure = lazy(() => import('./Machine').then((module) => ({ default: module.ExamFigure })));

export function CardMedia({ card }: { card: Pick<TermCard, 'figure' | 'images'> }) {
  return (
    <>
      {card.images?.map((image, index) => <img className="card-image" src={image.src} alt={image.alt} key={index} loading="lazy" />)}
      {card.figure ? <Suspense fallback={null}><ExamFigure id={card.figure} /></Suspense> : null}
    </>
  );
}
