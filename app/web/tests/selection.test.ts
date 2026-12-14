import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ACTION_BAR_GAP_PX,
  TOOL_RAIL_ZONE_RIGHT_PX,
  CONTEXT_MENU_GROUPS,
  ORGANIZER_ENTRIES,
  STICKY_BAR_ENTRIES,
  STICKY_BAR_SEPARATORS_AFTER,
  STICKY_DEFAULT_FILL,
  STICKY_SIZE_PRESETS,
  STICKY_PRESET_SIZES,
  isWideSticky,
  stickySizePreset,
  FONT_SIZE_PRESETS,
  MIRO_STICKY_PALETTE,
  MIRO_FILL_COLORS,
  MIRO_TEXT_COLORS,
  SHAPE_OPTIONS,
  SWITCH_TYPE_OPTIONS,
  SWITCH_TYPE_COLLAPSED_COUNT,
  activeSwitchTypeId,
  renderedShapeTextColor,
  SHAPE_BAR_ENTRIES,
  SHAPE_BAR_SEPARATORS_AFTER,
  planShapeBar,
  SHAPE_DEFAULT_FILL,
  TEXT_BAR_ENTRIES,
  TEXT_BAR_SEPARATORS_AFTER,
  TEXT_DEFAULT_FONT_SIZE,
  MIN_TEXT_FONT_SIZE,
  MAX_TEXT_FONT_SIZE,
  planTextBar,
  planFontSizeStep,
  planStickyBar,
  planContextMenu,
  planZOrder,
  planZOrderBounds,
  sortElementsForRender,
  planMoveToLayerFrames,
  FRAME_FORMATS,
  FRAME_RATIO_IDS,
  MAX_DIMENSION,
  MIN_DIMENSION,
  boardKeyAction,
  swatchColorActive,
  captureIds,
  commitBulkAction,
  commitGroupDrag,
  commitGroupResize,
  COLLAPSED_ACTION_BAR_SIZE,
  computeResizeFrame,
  normalizeRect,
  planActionBarPlacement,
  planBulkAction,
  commitBulkParallel,
  planFrameAttach,
  planFrameNestDepths,
  planFrameNestTarget,
  planGroupDrag,
  withFrameMembers,
  rectFullyContains,
  pendingToolAfterPlacement,
  pendingToolFromArm,
  frameFormatSize,
  pendingToolFromFrameFormat,
  planFrameRatio,
  planGroupResize,
  rectsIntersect,
  FONT_FAMILIES,
  DEFAULT_FONT_FAMILY_ID,
  fontFamilyName,
  renderedFontFamilyId,
  shapeInk,
  selectAllIds,
  planUnlockAll,
  snapGroupDelta,
  CANVAS_GRID_STEP,
  toggleId,
  type FrameFormatId,
  type Rect,
  type ResizeEntry,
} from '../src/selection';

/**
 * REQ-01 → REQ-06 — calculs de la multi-sélection (le rendu navigateur est vérifié
 * par le test manuel documenté dans docs/manual-tests.md ; ici on prouve la logique).
 */

function box(id: string, x: number, y: number, w = 20, h = 20): Rect & { id: string } {
  return { id, x, y, w, h };
}

describe('Revue quick finding 2 — encre du texte interne de forme selon la luminance', () => {
  it('fond blanc paritaire Miro → encre sombre DESIGN.md', () => {
    assert.equal(shapeInk('#ffffff'), '#1f2328');
  });

  it('fill encre E02 hérité (forme legacy sombre) → encre claire lisible', () => {
    assert.equal(shapeInk('#1f2328'), '#f7f7f5');
  });

  it('couleur non parseable → repli encre sombre (aucun crash)', () => {
    assert.equal(shapeInk('rouge'), '#1f2328');
    assert.equal(shapeInk('#GGHHII'), '#1f2328');
  });

  it('tons intermédiaires : le seuil de luminance bascule l encre au bon endroit', () => {
    // Gris uniforme : luminance = valeur du canal / 255 ; seuil 0.35 ≈ #59.
    assert.equal(shapeInk('#505050'), '#f7f7f5', 'gris sous le seuil → encre claire');
    assert.equal(shapeInk('#a0a0a0'), '#1f2328', 'gris clair au-dessus du seuil → encre sombre');
  });
});

describe('REQ-05/REQ-06 (story tracé au drag) — projetage des armements en pendingTool', () => {
  it('les 7 kinds du popover Formes se projettent chacun en {kind: shape, shape}', () => {
    const kinds = ['rectangle', 'rounded-square', 'ellipse', 'diamond', 'star', 'triangle', 'callout'] as const;
    for (const kind of kinds) {
      assert.deepEqual(pendingToolFromArm(kind), { kind: 'shape', shape: kind }, `${kind} armable`);
    }
  });

  it('les autres armements gardent leur comportement historique (déplacement sans changement)', () => {
    assert.equal(pendingToolFromArm('select'), null, 'Sélection n arme rien');
    assert.equal(pendingToolFromArm('hand'), null, 'Hand est une navigation pure — REQ-03');
    assert.deepEqual(pendingToolFromArm('text'), { kind: 'text' });
    assert.deepEqual(pendingToolFromArm('comment'), { kind: 'comment' }, 'E03/S3 : commentaire sans shape par défaut');
  });

  it('la consommation au relâcher du tracé reste pendingToolAfterPlacement (retour Sélection)', () => {
    // REQ-06 — le geste de tracé consomme l'outil comme un posage synchrone ; la règle pure est inchangée.
    for (const kind of ['rectangle', 'star', 'callout'] as const) {
      assert.equal(pendingToolAfterPlacement({ kind: 'shape', shape: kind }), null, `${kind} consommé au relâcher`);
    }
  });
});

describe('Multi-sélection — marquee, bascule, sélection totale', () => {
  it('REQ-01 : normalizeRect ordonne les coins quelle que soit la direction du geste', () => {
    const rect = normalizeRect({ x: 300, y: 400 }, { x: 100, y: 200 }); // drag vers le haut-gauche
    assert.deepEqual(rect, { x: 100, y: 200, w: 200, h: 200 });

    const reversed = normalizeRect({ x: 100, y: 200 }, { x: 300, y: 400 });
    assert.deepEqual(reversed, rect); // invariant de sens : même rectangle
  });

  it('REQ-02 « traversé ou contenu » : capture intersection non vide seulement', () => {
    const marquee: Rect = { x: 100, y: 100, w: 100, h: 100 };
    assert.ok(rectsIntersect(marquee, box('contenu', 120, 120)), 'entièrement contenu → capturé');
    assert.ok(rectsIntersect(marquee, box('traverse-haut-gauche', 50, 50, 80, 80)), 'traversé par un coin (emprise 50–130) → capturé');
    assert.ok(rectsIntersect(marquee, box('traverse-large', 80, 150, 200, 10)), 'bande plus large que le rectangle qui la traverse → captée');
    assert.ok(!rectsIntersect(marquee, box('loin', 500, 500)), 'hors du rectangle → non capté');
    // Intervalles fermés : un simple effleurement de bord compte comme « traversé ».
    assert.ok(rectsIntersect(marquee, box('bord', 200, 150, 10, 10)), 'bord touchant → capturé');

    const captured = captureIds(
      [box('a', 120, 120), box('b', 90, 90), box('c', 500, 500), box('d', 300, 80)],
      marquee,
    );
    assert.deepEqual([...captured].sort(), ['a', 'b']);
  });

  it('REQ-02 : chaque axe de rectsIntersect est discriminé — strictement hors à gauche/droite/haut/bas (revue VG-1)', () => {
    // Les cas négatifs existants ne rejetaient que la clause « droite » ; supprimer une autre
    // clause doit faire échouer AUSSI ce test, pas rester vert.
    const marquee: Rect = { x: 100, y: 100, w: 100, h: 100 };
    assert.ok(!rectsIntersect(marquee, box('gauche', 50, 120, 49, 20)), 'emprise 50–99 < 100 → strictement à gauche, non capté');
    assert.ok(!rectsIntersect(marquee, box('droite', 201, 120, 20, 20)), 'démarre à 201 > 200 → strictement à droite, non capté');
    assert.ok(!rectsIntersect(marquee, box('haut', 120, 50, 20, 49)), 'emprise y 50–99 < 100 → strictement au-dessus, non capté');
    assert.ok(!rectsIntersect(marquee, box('bas', 120, 201, 20, 20)), 'démarre à y=201 > 200 → strictement en dessous, non capté');
  });

  it('REQ-02 (Verify OKR-2) : demi-grille hebdo — la moitié tracée est captée, l’autre non', () => {
    // Grille 4×2 d'éléments de 100×80 ; le marquee couvre les 3 premières colonnes.
    const grid = [0, 1, 2, 3].flatMap((col) => [0, 1].map((row) => box(`c${col}r${row}`, col * 100, row * 80, 100, 80)));
    const half: Rect = { x: -50, y: -50, w: 349, h: 300 }; // bord droit à x=299 : colonnes 0–2 capturées, colonne 3 (x≥300) hors rectangle
    const captured = captureIds(grid, half);
    assert.equal(captured.size, 6, 'les 6 éléments des 3 premières colonnes sont sélectionnés');
    assert.ok(!captured.has('c3r0') && !captured.has('c3r1'), 'la 4e colonne reste hors sélection');
  });

  it('REQ-03 : Maj+clic bascule un élément seul, le reste intact', () => {
    const base = new Set(['a', 'b']);
    const added = toggleId(base, 'c');
    assert.deepEqual([...added].sort(), ['a', 'b', 'c'], "Maj+clic ajoute l'élément");
    assert.deepEqual([...base].sort(), ['a', 'b'], "la sélection d'origine n'est pas mutée");

    const removed = toggleId(added, 'b');
    assert.deepEqual([...removed].sort(), ['a', 'c'], "Maj+clic retire l'élément déjà sélectionné");

    assert.equal(toggleId(new Set(['x']), 'y').has('y'), true); // cas unité seul
  });

  it('REQ-05 : Ctrl+A — tout sélectionner inclut les ids verrouillés (revue VG-4)', () => {
    // La pure reçoit de vraies formes d'éléments (pas des ids déjà projetés) : le test porte
    // désormais sur lockLevel présent, comme le board réel.
    const elements = [
      { id: 'a', lockLevel: 'none' },
      { id: 'b', lockLevel: 'simple' },
      { id: 'c', lockLevel: 'protected' },
    ];
    assert.deepEqual([...selectAllIds(elements)].sort(), ['a', 'b', 'c'], 'verrous compris — la sélection est toujours autorisée');
  });

  it('REQ-05 / REQ-06 : décisions clavier du board (hors zone de saisie)', () => {
    // Échap vide la sélection, panneau/outils fermés par ailleurs côté vue.
    assert.equal(boardKeyAction({ key: 'Escape', ctrlOrMeta: false, inField: false, selectionSize: 0 }), 'clear-selection');
    // Ctrl+A (ou Cmd+A sur Mac) hors champ → tout sélectionner ; dans un INPUT/TEXTAREA
    // le Ctrl+A natif du champ (tout sélectionner comme texte) est préservé.
    assert.equal(boardKeyAction({ key: 'a', ctrlOrMeta: true, inField: false, selectionSize: 0 }), 'select-all');
    assert.equal(boardKeyAction({ key: 'A', ctrlOrMeta: false, inField: true, selectionSize: 0 }), null);
    assert.equal(boardKeyAction({ key: 'a', ctrlOrMeta: true, inField: true, selectionSize: 3 }), null);
    // Aucun autre évènement ne déclenche d'action board.
    assert.equal(boardKeyAction({ key: 'b', ctrlOrMeta: false, inField: false, selectionSize: 1 }), null);
  });

  it('VG-2 : chaque garde du pur clavier est discriminée isolément', () => {
    // « a » SEUL hors champ ne sélectionne jamais tout — retirer `ctrlOrMeta &&` ferait passer
    // toute la suite sans ce cas.
    assert.equal(boardKeyAction({ key: 'a', ctrlOrMeta: false, inField: false, selectionSize: 0 }), null);
    // Verr. Maj / CapsLock : Ctrl+A majuscule fonctionne aussi (couvre `.toLowerCase()`).
    assert.equal(boardKeyAction({ key: 'A', ctrlOrMeta: true, inField: false, selectionSize: 0 }), 'select-all');
    // EDGE-9 : Ctrl/Meta+Suppr = raccourci natif préservé, aucune action board.
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: true, inField: false, selectionSize: 1 }), null);
  });

  it('REQ-08 (epic-historique-restaurable story 1) : Ctrl/Cmd+Z annule, Ctrl/Y et Ctrl+Maj+Z rétablissent', () => {
    // Les DEUX variantes redo honorées — décision demandeur 2026-12-12.
    assert.equal(boardKeyAction({ key: 'z', ctrlOrMeta: true, inField: false, selectionSize: 0 }), 'undo');
    assert.equal(boardKeyAction({ key: 'Z', ctrlOrMeta: true, shift: true, inField: false, selectionSize: 0 }), 'redo'); // Ctrl+Maj+Z (Majuscule = Shift) ;
    assert.equal(boardKeyAction({ key: 'y', ctrlOrMeta: true, inField: false, selectionSize: 2 }), 'redo'); // Ctrl+Y.
    // cmd (Mac) passe par le même drapeau ctrlOrMeta côté vue — cas Mac couvert par la construction.
    assert.equal(boardKeyAction({ key: 'z', ctrlOrMeta: true, inField: false, selectionSize: 0, alt: false }), 'undo');
    // Garde NEVER : dans un champ éditable (titre, texte interne, commentaire) l'undo natif du
    // navigateur survit — le raccourci board n'est JAMAIS intercepté.
    assert.equal(boardKeyAction({ key: 'z', ctrlOrMeta: true, inField: true, selectionSize: 0 }), null);
    assert.equal(boardKeyAction({ key: 'y', ctrlOrMeta: true, inField: true, selectionSize: 1 }), null);
    // Sans Ctrl/Meta : « z »/« y » seuls restent des frappes sans action board (jamais détournées).
    assert.equal(boardKeyAction({ key: 'z', ctrlOrMeta: false, shift: true, inField: false, selectionSize: 0 }), null);
    assert.equal(boardKeyAction({ key: 'y', ctrlOrMeta: false, inField: false, selectionSize: 3 }), null);
  });

  it('Suppr au clavier — renégociation demandeur 2026-12-11 : mono ET multi comme Miro (Never VG-1 annulé)', () => {
    // Un élément → suppression clavier autorisée (inchangé).
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: false, selectionSize: 1 }), 'delete-selection');
    // Multi-sélection ≥ 2 → delete-selection AUSSI : la vue route toute taille par le pipeline
    // groupe (verrous autrui laissés intacts et nommés au toast — INV-2), plus de no-op silencieux.
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: false, selectionSize: 2 }), 'delete-selection');
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: false, selectionSize: 20 }), 'delete-selection');
    // Aucune sélection : l action part mais le planner ne produit aucune cible → no-op côté vue.
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: false, selectionSize: 0 }), 'delete-selection');
    // Dans un INPUT/TEXTAREA le comportement natif du champ est préservé (toute taille).
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: true, selectionSize: 3 }), null);
  });

  it('REQ-04 / ELN-1 élargi : commitGroupDrag stoppe au premier refus ; persisted = préfixe patché (revue VG-2, ADV-1)', async () => {
    const entries = [
      { id: 'a', startX: 0, startY: 0 },
      { id: 'b', startX: 10, startY: 0 },
      { id: 'c', startX: 20, startY: 5 },
    ];
    const attempted: string[] = [];
    const result = await commitGroupDrag(entries, 3, -2, async (id) => {
      attempted.push(id);
      return id !== 'b'; // refus serveur sur le deuxième élément
    });
    assert.equal(result.ok, false, 'premier refus → la séquence échoue');
    assert.deepEqual(attempted, ['a', 'b'], "'c' n'est PAS tenté après le refus sur 'b'");
    assert.equal(result.persisted, 1, "'a' persisté avant le refus ; 'b' et 'c' jamais au serveur → la vue les remet localement (ELN-1 hors ligne)");
  });

  it('Suppression groupee parallele (renégociation 2026-12-11) — toutes les cibles lancees ensemble, refus non bloquant', async () => {
    const targets = ['a', 'b', 'c', 'd'];
    const attempted: string[] = [];
    // « b » refuse : les cibles suivantes sont TENTEES quand même (une suppression est independante —
    // la politique séquentielle « premier refus → arrêt » n a pas d objet ici).
    const result = await commitBulkParallel(targets, async (id) => {
      attempted.push(id);
      return id !== 'b';
    });
    assert.equal(attempted.length, targets.length, 'les 4 cibles sont parties — aucune arrette la sequence');
    assert.deepEqual(new Set(attempted), new Set(targets));
    assert.equal(result.ok, false);
    assert.equal(result.done, 3, 'le serveur a confirme 3 suppressions sur 4 ; la vue realigne par refreshElements()');
  });

  it('commitBulkParallel — tout reussit → ok ; aucune cible → ok trivial', async () => {
    const all = await commitBulkParallel(['a', 'b'], async () => true);
    assert.deepEqual(all, { ok: true, done: 2 });
    const none = await commitBulkParallel([], async () => false);
    assert.deepEqual(none, { ok: true, done: 0 });
  });

  it('REQ-04 : commitGroupDrag patche chaque élément avec départ + décalage unique partagé, ok si tous persistés', async () => {
    const entries = [
      { id: 'a', startX: 0, startY: 0 },
      { id: 'b', startX: 10, startY: 5 },
    ];
    const positions = new Map<string, { x: number; y: number }>();
    const result = await commitGroupDrag(entries, -7, 4, async (id, position) => {
      positions.set(id, position);
      return true;
    });
    assert.equal(result.ok, true);
    assert.equal(result.persisted, entries.length, 'tous les éléments sont au serveur');
    // Décalage unique partagé → alignement exact garanti quel que soit le départ (REQ-04).
    assert.deepEqual(positions.get('a'), { x: -7, y: 4 });
    assert.deepEqual(positions.get('b'), { x: 3, y: 9 });
  });

  it('REQ-04 / décision 2026-12-08 : planGroupDrag — seuls les déverrouillés avancent, verrous cités au toast (revue VG-3)', () => {
    const elements = [
      { id: 'libre-a', x: 10.4, y: -2.6, lockLevel: 'none' },
      { id: 'protege-alice', x: 50, y: 50, lockLevel: 'protected', lockedBy: 'alice' },
      { id: 'simple-bob', x: 80.2, y: 0, lockLevel: 'simple', lockedBy: 'bob' },
    ];
    const plan = planGroupDrag(elements, new Set(['libre-a', 'protege-alice', 'simple-bob']));
    // Positions de départ ENTIÈRES même après posage flottant (REQ-04 « positions monde entières », revue ADV-7/EDGE-11).
    assert.deepEqual(plan.moving, [{ id: 'libre-a', startX: 10, startY: -3 }], 'seul le déverrouillé avance ; départ arrondi');
    assert.equal(
      plan.lockNote,
      'Élément(s) verrouillé(s) par alice, bob — laissé(s) en place pendant le déplacement.',
      'toast nommé agrégeant les poseurs (décision 2026-12-08)',
    );
  });

  it('REQ-04 : planGroupDrag — groupe 100 % libre sans toast ; verrou anonyme repli « — » ; poseur dédupliqué', () => {
    const free = planGroupDrag([{ id: 'a', x: 1.2, y: 2.8, lockLevel: 'none' }], new Set(['a']));
    assert.equal(free.lockNote, null, 'aucun verrou dans le geste → aucun toast mémorisé');
    assert.deepEqual(free.moving, [{ id: 'a', startX: 1, startY: 3 }]);

    const anonymous = planGroupDrag(
      [
        { id: 'x', x: 0, y: 0, lockLevel: 'simple' }, // pas de lockedBy → repli « — » (INV-2)
        { id: 'y', x: 5, y: 5, lockLevel: 'none' },
      ],
      new Set(['x', 'y']),
    );
    assert.equal(anonymous.lockNote, 'Élément(s) verrouillé(s) par — — laissé(s) en place pendant le déplacement.');

    const dedup = planGroupDrag(
      [
        { id: 'p1', x: 0, y: 0, lockLevel: 'protected', lockedBy: 'alice' },
        { id: 'p2', x: 9, y: 9, lockLevel: 'protected', lockedBy: 'alice' },
        { id: 'f', x: 3, y: 3, lockLevel: 'none' },
      ],
      new Set(['p1', 'p2', 'f']),
    );
    assert.equal(
      dedup.lockNote,
      'Élément(s) verrouillé(s) par alice — laissé(s) en place pendant le déplacement.',
      'un poseur cité une seule fois',
    );
  });

  it('REQ-05 : les ids hors board sont ignorés par le plan de drag', () => {
    const plan = planGroupDrag([{ id: 'a', x: 1, y: 1, lockLevel: 'none' }], new Set(['a', 'fantome']));
    assert.deepEqual(plan.moving, [{ id: 'a', startX: 1, startY: 1 }]);
  });
});

/** S4 (REQ-09..REQ-12) — tool-rail : armement clavier V/T/R/O/D comme Miro. Le rendu du rail et
 *  les gestes posage suivent la doctrine navigateur manuel de docs/manual-tests.md (section Tool-rail)
 *  — depuis la renégociation 2026-12-11, les outils sont à usage unique (voir bloc S1 ci-dessous). */
describe('S4 tool-rail — raccourcis d armement V/T/R/O/D', () => {
  const base = { ctrlOrMeta: false, inField: false, selectionSize: 0 };

  it('REQ-11 : chaque touche arme son outil', () => {
    assert.deepEqual(boardKeyAction({ ...base, key: 'v' }), { arm: 'select' });
    assert.deepEqual(boardKeyAction({ ...base, key: 't' }), { arm: 'text' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'r' }), { arm: 'rectangle' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'o' }), { arm: 'ellipse' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'd' }), { arm: 'diamond' });
  });

  it('REQ-11 : Maj/CapsLock (lettre majuscule) arme aussi — `.toLowerCase()` couvert', () => {
    assert.deepEqual(boardKeyAction({ ...base, key: 'V' }), { arm: 'select' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'D' }), { arm: 'diamond' });
  });

  it('REQ-11 : jamais dans une zone de saisie — la frappe native du champ est préservée', () => {
    for (const key of ['v', 't', 'r', 'o', 'd']) {
      assert.equal(boardKeyAction({ ...base, inField: true, key }), null, `« ${key} » dans un champ n arme aucun outil`);
    }
  });

  it('REQ-11 : jamais avec Ctrl/Meta/Alt maintenu — raccourcis navigateur/système préservés', () => {
    // story copier/coller (renégociation demandeur 2026-12-12) : V et D quittent cette liste avec
    // Ctrl/Meta — ils portent désormais `paste`/`duplicate`. Alt reste UNIVERSELLEMENT préservé.
    for (const key of ['t', 'r', 'o']) {
      assert.equal(boardKeyAction({ ...base, ctrlOrMeta: true, key }), null);
    }
    for (const key of ['v', 'h', 't', 'r', 'o', 'd', 'n', 'f']) {
      assert.equal(boardKeyAction({ ...base, alt: true, key }), null); // Alt/AltGr des claviers FR : jamais détourné.
    }
    // Sans modificateur, une autre lettre ne déclenche toujours aucune action.
    assert.equal(boardKeyAction({ ...base, key: 'b' }), null);
  });

  it('non-régression : les actions existantes gardent leur forme et leur garde', () => {
    // Ctrl+A hors champ → select-all ; « a » seul ne déclenche pas l armement (aucune touche V/T/R/O/D).
    assert.equal(boardKeyAction({ ...base, key: 'a', ctrlOrMeta: true }), 'select-all');
    assert.equal(boardKeyAction({ ...base, key: 'a' }), null);
    // Échap conserve sa priorité sur l'armement (aucune touche d'armement ≠ Escape).
    assert.equal(boardKeyAction({ ...base, key: 'Escape', selectionSize: 2 }), 'clear-selection');
    // Delete ne plante jamais une action d'armement : sa garde unitaire est inchangée.
    assert.equal(boardKeyAction({ ...base, key: 'Delete', selectionSize: 1 }), 'delete-selection');
  });
});

/** Story cycle de vie des outils (REQ-01/REQ-03, renégociation demandeur 2026-12-11) — « one-time use »
 *  façon Miro : consommation au posage + bascule Sélection ⇄ Hand H/V hors zone de saisie. */
describe('S1 cycle de vie des outils — usage unique + Sélection ⇄ Hand', () => {
  const base = { ctrlOrMeta: false, inField: false, selectionSize: 0 };

  it('REQ-03 : h arme le mode Hand, v y revient — sélection jamais effacée par l armement', () => {
    assert.deepEqual(boardKeyAction({ ...base, key: 'h' }), { arm: 'hand' });
    assert.deepEqual(boardKeyAction({ ...base, selectionSize: 3, key: 'v' }), { arm: 'select' }, 'V revient à Sélection même sélection non vide — la sélection est portée par l état du board, pas touchée ici');
    // Maj/CapsLock : comme V/T/R/O/D, `.toLowerCase()` couvre les lettres majuscules.
    assert.deepEqual(boardKeyAction({ ...base, key: 'H' }), { arm: 'hand' });
  });

  it('REQ-03 : H jamais détourné ; V passe au presse-papiers sous Ctrl/Meta (renégociation 2026-12-12)', () => {
    for (const key of ['h', 'v', 'H', 'V']) {
      assert.equal(boardKeyAction({ ...base, inField: true, key }), null, `« ${key} » dans un champ n arme aucun outil`);
      assert.equal(boardKeyAction({ ...base, alt: true, key }), null, `${key} avec Alt/AltGr préservé`);
    }
    // H garde sa protection navigateur ; V/Vmaj avec Ctrl/Meta = `paste` — renégociation demandeur
    // 2026-12-12 (parité Miro) : la note « raccourci navigateur préservé » de S4 ne vaut plus pour V hors champ.
    assert.equal(boardKeyAction({ ...base, ctrlOrMeta: true, key: 'h' }), null);
    assert.equal(boardKeyAction({ ...base, ctrlOrMeta: true, key: 'H' }), null);
    assert.equal(boardKeyAction({ ...base, ctrlOrMeta: true, key: 'v' }), 'paste');
    assert.equal(boardKeyAction({ ...base, ctrlOrMeta: true, key: 'V' }), 'paste');
  });

  it('REQ-01 : le posage consomme texte et forme — retour Sélection ; commentaire E03 conservé', () => {
    assert.equal(pendingToolAfterPlacement({ kind: 'text' }), null, 'texte posé → outil consommé (usage unique)');
    assert.equal(pendingToolAfterPlacement({ kind: 'shape', shape: 'rectangle' }), null, 'forme posée → outil consommé');
    assert.equal(pendingToolAfterPlacement(null), null, 'rien d armé → toujours rien après un geste qui n arme pas');
    // Exception non renégociée : le composeur commentaire E03 consomme l outil à sa source — la vue
    // lui passe le pendingTool tel quel (la doc Miro exempte le commentaire ; écart connu du ticket).
    const comment = { kind: 'comment' } as const;
    assert.equal(pendingToolAfterPlacement(comment), comment, 'le commentaire traverse le pur sans transformation');
  });

  it('non-régression : les touches existantes gardent leur armement S4 inchangé', () => {
    for (const [key, tool] of [['t', 'text'], ['r', 'rectangle'], ['o', 'ellipse'], ['d', 'diamond']] as const) {
      assert.deepEqual(boardKeyAction({ ...base, key }), { arm: tool });
    }
  });
});

/** S6 (REQ-15) — planner d'ancrage de la barre d'actions : au-dessus par défaut, en dessous si
 *  near-edge haut, centre clampé dans le conteneur, repli ⋯ quand la place manque réellement. */
describe('S6 ancrage barre actions — planActionBarPlacement', () => {
  const container = { width: 1200, height: 800 };
  const bar = { width: 400, height: 44 };

  it('REQ-15 : au-dessus de la boîte écran, centrée sur la sélection', () => {
    // Boîte écran x 300–500 (centre 400), y 300.
    const plan = planActionBarPlacement({ x: 300, y: 300, w: 200, h: 100 }, container, bar);
    assert.equal(plan.placement, 'above');
    assert.equal(plan.centerX, 400, 'centrée horizontalement sur la sélection (union)');
    assert.equal(plan.top, 300 - ACTION_BAR_GAP_PX - 44, 'top = bord haut de la boîte − écart − hauteur barre');
    assert.equal(plan.collapsed, false);
  });

  it('REQ-15 near-edge haut : place au-dessus insuffisante → la barre passe EN DESSOUS', () => {
    // La sélection est collée en haut : y - écart - hauteur < 0.
    const plan = planActionBarPlacement({ x: 300, y: 20, w: 200, h: 100 }, container, bar);
    assert.equal(plan.placement, 'below');
    assert.equal(plan.top, 20 + 100 + ACTION_BAR_GAP_PX, 'dessous = bord bas de la boîte + écart');
    // Frontière exacte : juste assez de place au-dessus reste « above ».
    const justAbove = planActionBarPlacement({ x: 300, y: ACTION_BAR_GAP_PX + bar.height, w: 10, h: 10 }, container, bar);
    assert.equal(justAbove.placement, 'above');
  });

  it('REQ-15 : centre clampé aux bords — garde-maintien ANTI-RAIL (retours demandeur 2026-12-13)', () => {
    // Sélection contre le bord gauche : la marge gauche est désormais celle du tool-rail quand elle tient
    // (sinon les clics des contrôles gauches de la pilule étaient interceptés par un bouton du rail).
    const left = planActionBarPlacement({ x: 0, y: 300, w: 40, h: 40 }, container, bar);
    assert.equal(left.centerX, TOOL_RAIL_ZONE_RIGHT_PX + bar.width / 2, 'clamp anti-rail : la pilule naît à droite de la zone rail');
    // Sélection contre le bord droit : clamp symétrique inchangé.
    const right = planActionBarPlacement({ x: container.width - 30, y: 300, w: 30, h: 40 }, container, bar);
    assert.equal(right.centerX, container.width - 8 - bar.width / 2, 'clamp à la marge droite');
  });

  it('anti-rail : conteneur trop étroit pour dégager le rail → repli sur le clamp historique (pas de débord)', () => {
    // La garde ne s'applique QUE si « zone rail + barre pleine » tient dans le conteneur (frontière :
    // width = 84 + bar.width). Juste en dessous : clamp historique ; au-dessus, la garde reprend la main.
    const tightContainer = { width: TOOL_RAIL_ZONE_RIGHT_PX + bar.width, height: 800 }; // < frontière → hors garde
    const plan = planActionBarPlacement({ x: 0, y: 300, w: 40, h: 40 }, tightContainer, bar);
    assert.equal(plan.centerX, 8 + bar.width / 2, 'fenêtre trop étroite : clamp historique conservé');
    const roomy = planActionBarPlacement({ x: 0, y: 300, w: 40, h: 40 }, { width: TOOL_RAIL_ZONE_RIGHT_PX + bar.width + 8, height: 800 }, bar);
    assert.equal(roomy.centerX, TOOL_RAIL_ZONE_RIGHT_PX + bar.width / 2, 'au-delà de la frontière, la garde anti-rail reprend la main');
  });

  it('décision d intention : repli ⋯ dynamique — trigger = manque de place réel, pas un breakpoint', () => {
    // Barre pleine trop large pour tenir entre les bords → pastille ancrée au même point.
    const tight = planActionBarPlacement({ x: 10, y: 300, w: 60, h: 40 }, { width: 200, height: 800 }, bar);
    assert.equal(tight.collapsed, true);
    // Le clamp du repli utilise la taille de la pastille (COLLAPSED_ACTION_BAR_SIZE), pas celle de la barre.
    // Marge GAUCHE = zone rail quand elle tient (garde anti-rail retours demandeur 2026-12-13, ci-dessus) —
    // le clamp se fait TOUJOURS avec la taille de la PASTILLE ici, ce que cet écart prouve.
    assert.equal(
      planActionBarPlacement({ x: 0, y: 300, w: 40, h: 40 }, { width: 200, height: 800 }, bar).centerX,
      TOOL_RAIL_ZONE_RIGHT_PX + COLLAPSED_ACTION_BAR_SIZE.width / 2,
      'clamp pastille : marge gauche repoussée à droite du rail',
    );
    assert.equal(
      planActionBarPlacement({ x: 160, y: 300, w: 40, h: 40 }, { width: 200, height: 800 }, bar).centerX,
      200 - 8 - COLLAPSED_ACTION_BAR_SIZE.width / 2,
      'clamp pastille : marge droite',
    );
    // Juste assez de place pour la barre pleine → PAS de repli.
    const fits = planActionBarPlacement({ x: 10, y: 300, w: 60, h: 40 }, { width: bar.width + 16, height: 800 }, bar);
    assert.equal(fits.collapsed, false, 'barre pleine + marges tient exactement → barre rendue');
  });

  it('EDGE-2 (revue S6) : garde verticale — « below » ne peut pas déborder du conteneur', () => {
    // Sélection collée en haut ET s'étendant bien au-delà du bas : ni au-dessus ni en dessous ne tient.
    const huge = { x: 300, y: 20, w: 200, h: 1400 };
    const plan = planActionBarPlacement(huge, container, bar);
    assert.equal(plan.placement, 'below');
    assert.ok(
      plan.top + bar.height <= container.height,
      `le top clampé (${plan.top}) garde la barre entièrement dans le conteneur (REQ-15)`,
    );
    // Le clamp ne touche pas les cas normaux : un « below » qui tient garde son top naturel.
    const normal = planActionBarPlacement({ x: 300, y: 20, w: 200, h: 100 }, container, bar);
    assert.equal(normal.top, 20 + 100 + ACTION_BAR_GAP_PX);
  });
});

/** S6 (REQ-16 / INV-2) — planner d'action groupe : cibles éligibles + toast nommé agrégé. */
describe('S6 actions groupe — planBulkAction', () => {
  const els = [
    { id: 'texte-libre', type: 'text', lockLevel: 'none' },
    { id: 'forme-libre', type: 'shape', lockLevel: 'none' },
    { id: 'image-a', type: 'image', lockLevel: 'none' },
    { id: 'texte-simple-bob', type: 'text', lockLevel: 'simple', lockedBy: 'bob' },
    { id: 'forme-protegee-alice', type: 'shape', lockLevel: 'protected', lockedBy: 'alice' },
  ];
  const all = new Set(els.map((e) => e.id));

  it('REQ-16 couleur : textes/formes déverrouillés seulement — images exclues en silence, verrous cités au toast', () => {
    const plan = planBulkAction(els, all, 'color', 'moi');
    assert.deepEqual(plan.targets, ['texte-libre', 'forme-libre'], "seuls les textes/formes déverrouillés sont ciblés");
    // Verrous laissés intacts → toast nommé agrégé ; l'image (exclue sans verrou) n'est jamais citée.
    // Formulation neutre sur la suite (revue S6 ADV-4/EDGE-1) : aucun « le reste suit » mensonger possible.
    assert.equal(
      plan.lockNote,
      'Élément(s) verrouillé(s) par bob, alice — laissé(s) intact(s).',
      'poseurs agrégés et dédupliqués une seule fois',
    );
  });

  it('INV-2 : un protégé autrui n est JAMAIS ciblé — verrou simple (tout user) et propre protégé suivent', () => {
    // Delete / verrous : seuls les protégés autrui sont laissés intacts.
    for (const action of ['lockSimple', 'lockProtected', 'unlock', 'delete'] as const) {
      const plan = planBulkAction(els, all, action, 'moi');
      assert.ok(!plan.targets.includes('forme-protegee-alice'), `${action} : protégé autrui jamais ciblé`);
      assert.deepEqual(
        plan.targets,
        ['texte-libre', 'forme-libre', 'image-a', 'texte-simple-bob'],
        `${action} : verrou simple de autrui et éléments libres suivent (« réversible par tous », E02)`,
      );
      assert.equal(plan.lockNote, 'Élément(s) verrouillé(s) par alice — laissé(s) intact(s).');
    }
  });

  it('INV-2 : protected sans poseur connu → repli « — » (calque planGroupDrag)', () => {
    const anonyme = [{ id: 'p', type: 'shape', lockLevel: 'protected' as const, lockedBy: null }];
    const plan = planBulkAction(anonyme, new Set(['p']), 'delete', 'moi');
    assert.deepEqual(plan.targets, []);
    // Cibles vides mais jamais muet (INV-2) : le toast nommé part quand même, sans affirmer qu'un reste suit.
    assert.equal(plan.lockNote, 'Élément(s) verrouillé(s) par — — laissé(s) intact(s).');
  });

  it('couleur : groupe sans verrous ni image → aucune note (jamais de toast muet)', () => {
    const plan = planBulkAction(
      [{ id: 'a', type: 'text', lockLevel: 'none' }, { id: 'b', type: 'shape', lockLevel: 'none' }],
      new Set(['a', 'b']),
      'color',
      'moi',
    );
    assert.deepEqual(plan.targets, ['a', 'b']);
    assert.equal(plan.lockNote, null);
  });

  it('les ids hors sélection sont ignorés (fantômes comme planGroupDrag)', () => {
    const plan = planBulkAction(els, new Set(['texte-libre']), 'color', 'moi');
    assert.deepEqual(plan.targets, ['texte-libre']);
    assert.equal(plan.lockNote, null);
  });

  it('INV-2 « refus mid-séquence » : commitBulkAction stoppe au premier refus ; done = préfixe réussi', async () => {
    const attempted: string[] = [];
    const result = await commitBulkAction(['a', 'b', 'c'], async (id) => {
      attempted.push(id);
      return id !== 'b'; // refus serveur sur la deuxième cible
    });
    assert.equal(result.ok, false);
    assert.deepEqual(attempted, ['a', 'b'], "'c' n'est PAS tenté après le refus — arrêt au premier refus (politique Q1a)");
    assert.equal(result.done, 1);

    const full = await commitBulkAction(['x', 'y'], async () => true);
    assert.deepEqual(full, { ok: true, done: 2 });
  });

  it('VG-1 (revue S6) : swatchColorActive — actif seulement si ≥1 cible ET toutes partagent la couleur', () => {
    const els = [
      { id: 'a', payload: { color: '#e03131' } },
      { id: 'b', payload: { color: '#e03131' } },
      { id: 'c', payload: {} }, // pas de couleur = teinte par défaut, jamais « active » brute
    ];
    assert.equal(swatchColorActive(['a', 'b'], els, '#e03131'), true, 'toutes les cibles partagent → anneau actif');
    assert.equal(
      swatchColorActive(['a', 'c'], els, '#e03131'),
      false,
      'une seule cible sur deux ne suffit PAS — une inversion every→some ferait tomber cette assertion',
    );
    assert.equal(swatchColorActive([], els, '#e03131'), false, 'aucune cible couleur → jamais actif');
    assert.equal(
      swatchColorActive(['a'], [{ id: 'fantome' }], '#e03131'),
      false,
      'cible absente des sources (résync) → pas d actif trompeur',
    );
  });
});

/** Story Pense-bête (REQ-09..REQ-11, renégociation demandeur 2026-12-11) — armement N hors zone de
 *  saisie sans modificateur ; planGroupResize ADMET le sticky avec sa politique « carré verrouillé »
 *  (le texte reste exclu) ; computeResizeFrame garde l'échelle uniforme sur les 4 coins pendant que
 *  shapes/images gardent leurs règles libres et Alt inchangés. Rendu navigateur : doctrine manuelle
 *  de docs/manual-tests.md (section Pense-bête). */
describe('Pense-bête — armement N, carré verrouillé au resize', () => {
  const base = { ctrlOrMeta: false, inField: false, selectionSize: 0 };

  it('REQ-10 : « n » arme le sticky hors zone de saisie et sans modificateur — comme les autres touches', () => {
    assert.deepEqual(boardKeyAction({ ...base, key: 'n' }), { arm: 'sticky' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'N' }), { arm: 'sticky' }, 'Maj/CapsLock couvert par .toLowerCase()');
  });

  it('REQ-10 : « n » jamais dans une zone de saisie ni avec Ctrl/Meta/Alt — frappe native préservée', () => {
    assert.equal(boardKeyAction({ ...base, inField: true, key: 'n' }), null, 'écrire un n dans un champ ne peut pas armer');
    assert.equal(boardKeyAction({ ...base, ctrlOrMeta: true, key: 'n' }), null);
    assert.equal(boardKeyAction({ ...base, alt: true, key: 'n' }), null, 'Alt/AltGr inclus (claviers FR)');
  });

  it('REQ-10 : armement projeté SANS couleur ; le posage consomme comme les autres outils', () => {
    assert.deepEqual(pendingToolFromArm('sticky'), { kind: 'sticky' }, "l'armement sans couleur ouvre le menu figé, il ne pose pas");
    // Usage unique (REQ-01) : sticky consommé au clic de posage comme texte/shape.
    assert.equal(pendingToolAfterPlacement({ kind: 'sticky', color: '#ffe066' }), null);
  });

  it('REQ-11 / REQ-06 : planGroupResize admet le sticky (carré verrouillé), exclut toujours le texte ; les co-sélectionnés gardent leurs règles', () => {
    const resEl = (id: string, type: string, x: number, y: number, w: number, h: number) => ({ id, type, x, y, w, h });
    // Sélection mêlée : texte + shape libre + image + sticky libre + sticky verrouillé autrui.
    const elements = [
      resEl('t1', 'text', 0, 0, 200, 40),
      { ...resEl('s1', 'shape', 300, 50.4, 120.6, 80) },
      resEl('i1', 'image', 500, 50, 240, 180),
      resEl('k1', 'sticky', 900, 0, 199.6, 200.4),
      { ...resEl('k2', 'sticky', 1200, 0, 200, 200), lockLevel: 'simple' as const, lockedBy: 'bob' },
    ];
    const plan = planGroupResize(elements, new Set(['t1', 's1', 'i1', 'k1', 'k2']));
    // Le texte ne porte JAMAIS de poignée (REQ-06) ; le sticky verrouifié est laissé intact et nommé.
    assert.deepEqual(plan.entries.map((entry) => entry.id), ['s1', 'i1', 'k1']);
    assert.equal(plan.lockNote, 'Élément(s) verrouillé(s) par bob — laissé(s) en place pendant le redimensionnement.');
    // Politique de ratio : les shapes/images ne portent AUCUN flag (comportement livré inchangé),
    // seul l'instantané sticky porte lockedAspect (ratio startW / startH verrouillé).
    assert.deepEqual(plan.entries.find((entry) => entry.id === 's1'), { id: 's1', startX: 300, startY: 50, startW: 121, startH: 80 });
    assert.equal(plan.entries.find((entry) => entry.id === 'i1')!.lockedAspect, undefined);
    assert.deepEqual(plan.entries.find((entry) => entry.id === 'k1'), { id: 'k1', startX: 900, startY: 0, startW: 200, startH: 200, lockedAspect: true });

    // Sticky seul : porteur de poignées — la vue monte bien le cadre sur un sticky isolé.
    const alone = planGroupResize([resEl('k', 'sticky', 10, 10, 200, 200)], new Set(['k']));
    assert.equal(alone.entries.length, 1);
    // Sélection texte seul : toujours AUCUNE entrée (non-régression REQ-06).
    assert.deepEqual(planGroupResize([resEl('t', 'text', 0, 0, 200, 40)], new Set(['t'])).entries, []);
  });

  it('REQ-11 / P-3 : le sticky verrouille son ratio d’origine (carré 1:1 et large 300×180 = 5:3) sur les 4 coins', () => {
    const entries: ResizeEntry[] = [{ id: 'k', startX: 100, startY: 100, startW: 200, startH: 200, lockedAspect: true }];
    // Boîte englobante au départ : (100,100) → (300,300).
    assert.deepEqual(computeResizeFrame(entries, 'se', { x: 450, y: 400 }, false), [{ id: 'k', x: 100, y: 100, w: 350, h: 350 }],
      "se : largeur domine le geste (350 > 300) → côté 350 « couvre » les deux axes ; ancre haut-gauche fixe");
    assert.deepEqual(computeResizeFrame(entries, 'nw', { x: -200, y: -100 }, false), [{ id: 'k', x: -200, y: -200, w: 500, h: 500 }],
      'nw : côté = largeur (500) ; ancre bas-droit (300,300) fixe');
    assert.deepEqual(computeResizeFrame(entries, 'ne', { x: 700, y: -50 }, false), [{ id: 'k', x: 100, y: -300, w: 600, h: 600 }],
      'ne : côté = largeur (600) ; ancre bas-gauche (100,300) fixe');
    assert.deepEqual(computeResizeFrame(entries, 'sw', { x: -50, y: 700 }, false), [{ id: 'k', x: -300, y: 100, w: 600, h: 600 }],
      "sw : côté = hauteur ici (600) ; ancre haut-droit (300,100) fixe");

    // Glisser vers l'intérieur sous le plancher → carré au MIN_DIMENSION sur les deux axes.
    assert.deepEqual(computeResizeFrame(entries, 'se', { x: 50.5, y: 49.7 }, false), [{ id: 'k', x: 100, y: 100, w: MIN_DIMENSION, h: MIN_DIMENSION }],
      'plancher MIN_DIMENSION conservé, forme carrée intacte');
    // Plafond : un geste démesuré ne produit jamais w ≠ h.
    for (const [corner, px, py] of [['se', 99_999, 88_888], ['nw', -99_999, -88_888], ['ne', 12_345.6, -99_999], ['sw', -99_999, 77_777]] as const) {
      const [only] = computeResizeFrame(entries, corner, { x: px, y: py }, false);
      assert.equal(only.w, only.h, `${corner} : toujours un carré aux extrêmes du geste`);
    }

    // P-3 : sticky large 300×180 (ratio 5:3) conserve son ratio sur tous les coins et aux bornes.
    const wide: ResizeEntry[] = [{ id: 'kw', startX: 100, startY: 100, startW: 300, startH: 180, lockedAspect: true }];
    assert.deepEqual(computeResizeFrame(wide, 'se', { x: 700, y: 340 }, false), [{ id: 'kw', x: 100, y: 100, w: 600, h: 360 }],
      'se : facteur ×2 sur w → h suit le ratio 5:3 (360)');
    assert.deepEqual(computeResizeFrame(wide, 'nw', { x: -50, y: 10 }, false), [{ id: 'kw', x: -50, y: 10, w: 450, h: 270 }],
      'nw : facteur ×1.5 → 450×270 ancré au coin bas-droit (400,280)');
    const [wideMin] = computeResizeFrame(wide, 'se', { x: 105, y: 105 }, false);
    assert.ok(wideMin.w >= MIN_DIMENSION && wideMin.h >= MIN_DIMENSION, 'plancher MIN_DIMENSION tenu sur les deux axes');
    assert.ok(Math.abs(wideMin.w / wideMin.h - 300 / 180) < 0.1, 'ratio 5:3 conservé au plancher');
    const [wideMax] = computeResizeFrame(wide, 'se', { x: 99_999, y: 99_999 }, false);
    assert.ok(wideMax.w <= MAX_DIMENSION && wideMax.h <= MAX_DIMENSION, 'plafond MAX_DIMENSION tenu sur les deux axes');
    assert.ok(Math.abs(wideMax.w / wideMax.h - 300 / 180) < 0.01, 'ratio 5:3 conservé au plafond');
  });

  it('REQ-11 (mélanges) : sticky ratio verrouillé pendant que la shape suit ses facteurs libres — Alt inchangé pour elle', () => {
    const mixed: ResizeEntry[] = [
      { id: 'k', startX: 0, startY: 0, startW: 100, startH: 100, lockedAspect: true },
      { id: 's', startX: 200, startY: 0, startW: 400, startH: 200 }, // shape 2:1 libre
    ];
    const sansAlt = computeResizeFrame(mixed, 'se', { x: 900, y: 500 }, false);
    assert.deepEqual(sansAlt.find((entry) => entry.id === 'k'), { id: 'k', x: 0, y: 0, w: 250, h: 250 }, "sticky : côté = max(150 ×1.5, 250 ×2.5)");
    assert.deepEqual(sansAlt.find((entry) => entry.id === 's'), { id: 's', x: 200, y: 0, w: 600, h: 500 }, 'shape : facteurs libres par axe — comportement livré inchangé');

    const avecAlt = computeResizeFrame(mixed, 'se', { x: 900, y: 500 }, true);
    assert.deepEqual(avecAlt.find((entry) => entry.id === 'k'), { id: 'k', x: 0, y: 0, w: 150, h: 150 }, "sticky : déjà carré — Alt ne change rien (côté = max des deux)");
    assert.deepEqual(avecAlt.find((entry) => entry.id === 's'), { id: 's', x: 200, y: 0, w: 600, h: 300 }, 'shape sous Alt : facteur uniforme dominant — livré inchangé');
    // Le comportement seul-à-seul des shapes/images reste gelé par la suite historique ci-dessous.
  });
});

/** story-redimensionnement-elements (REQ-01 → REQ-06) — poignées de coin : partition du geste,
 *  échelle groupée à ancre fixe dans les 4 coins, Alt = proportions, plancher MIN_DIMENSION et
 *  persistance « premier refus → arrêt ». Le rendu navigateur des poignées et le rollback réseau
 *  suivent la doctrine manuel de docs/manual-tests.md ; ici on prouve la logique pure. */
describe('Redimensionnement — poignées de coin, Alt pour les proportions', () => {
  /** Élément source du plan (forme résolution monde comme les apporte elementWorldBox). */
  function resEl(id: string, type: string, x: number, y: number, w: number, h: number, lockLevel = 'none', lockedBy: string | null = null) {
    return { id, type, x, y, w, h, lockLevel, lockedBy };
  }

  it('REQ-01 / REQ-06 : le texte n entre jamais dans l ensemble redimensionnable — sélection texte seul = aucune poignée', () => {
    const elements = [resEl('t1', 'text', 0, 0, 200, 40), resEl('t2', 'text', 300, 0, 150, 60)];
    const plan = planGroupResize(elements, new Set(['t1', 't2']));
    assert.deepEqual(plan.entries, [], 'texte seul : aucune entrée — la vue ne monte aucun cadre ni poignée (REQ-06)');
    assert.equal(plan.lockNote, null);

    // Sélection mixte : seuls shapes/images portent le geste ; le texte reste éligible au marquee
    // et suit le drag de déplacement comme aujourd'hui.
    const mixed = planGroupResize(
      [resEl('t1', 'text', 0, 0, 200, 40), resEl('s1', 'shape', 300, 50, 120, 80), resEl('i1', 'image', 500, 50, 240, 180)],
      new Set(['t1', 's1', 'i1']),
    );
    assert.deepEqual(mixed.entries.map((entry) => entry.id), ['s1', 'i1'], 'shape et image seuls dans l ensemble patché');
  });

  it('REQ-02 : plan de geste — géométries de départ entières, verrous exclus avec toast nommé agrégé (garde drag transposée)', () => {
    const elements = [
      { id: 'libre', type: 'shape' as const, x: 10.4, y: -2.6, w: 99.6, h: 50.2 },
      { id: 'verrou-alice', type: 'image' as const, x: 300, y: 0, w: 80, h: 60, lockLevel: 'protected' as const, lockedBy: 'alice' },
      { id: 'verrou-bob', type: 'shape' as const, x: 400.5, y: 10, w: 70, h: 70, lockLevel: 'simple' as const, lockedBy: 'bob' },
    ];
    const plan = planGroupResize(elements, new Set(['libre', 'verrou-alice', 'verrou-bob']));
    assert.deepEqual(plan.entries, [{ id: 'libre', startX: 10, startY: -3, startW: 100, startH: 50 }], 'seul le déverrouillé entre ; départ arrondi');
    assert.equal(
      plan.lockNote,
      'Élément(s) verrouillé(s) par alice, bob — laissé(s) en place pendant le redimensionnement.',
      'toast nommé agrégé des poseurs (même doctrine que le drag groupé)',
    );

    // 100 % libre → aucun toast mémorisé ; ids fantômes ignorés.
    const free = planGroupResize([{ id: 'a', type: 'shape' as const, x: 1.2, y: 2.8, w: 30, h: 30 }], new Set(['a', 'fantome']));
    assert.equal(free.lockNote, null);
    assert.deepEqual(free.entries.map((entry) => entry.id), ['a']);
  });

  it('REQ-02 : les 4 coins — l élément se redimensionne vers son coin d ancre opposé, fixes dans les deux axes', () => {
    const entries: ResizeEntry[] = [{ id: 'e', startX: 100, startY: 100, startW: 200, startH: 100 }];
    // Boîte englobante au départ : (100,100) → (300,200).
    assert.deepEqual(computeResizeFrame(entries, 'se', { x: 400, y: 350 }, false), [{ id: 'e', x: 100, y: 100, w: 300, h: 250 }],
      'se : coin haut-gauche (ancre) fixe — dimensions ×1.5 / ×2.5');
    assert.deepEqual(computeResizeFrame(entries, 'sw', { x: 0, y: 400 }, false), [{ id: 'e', x: 0, y: 100, w: 300, h: 300 }],
      'sw : bord gauche tiré → coin haut-DROIT (300,100) fixe');
    assert.deepEqual(computeResizeFrame(entries, 'ne', { x: 500, y: -50 }, false), [{ id: 'e', x: 100, y: -50, w: 400, h: 250 }],
      'ne : bord haut tiré → coin bas-GAUCHE (100,200) fixe');
    assert.deepEqual(computeResizeFrame(entries, 'nw', { x: -100, y: -100 }, false), [{ id: 'e', x: -100, y: -100, w: 400, h: 300 }],
      'nw : bords haut+gauche tirés → coin bas-droit (300,200) fixe');
    // Le geste vers le haut/gauche (coins inversés) marche aussi — les coins s ordonnent par l ancre.
    assert.deepEqual(computeResizeFrame(entries, 'se', { x: 50.5, y: 49.7 }, false), [{ id: 'e', x: 100, y: 100, w: MIN_DIMENSION, h: MIN_DIMENSION }],
      'pointeur à l intérieur : plancher MIN_DIMENSION sur les deux axes');
  });

  it('REQ-02 (matrice) : échelle groupée multi-éléments — chaque élément ancré à SON coin opposé, rendu entier', () => {
    const entries: ResizeEntry[] = [
      { id: 'a', startX: 0, startY: 0, startW: 100, startH: 50 },
      { id: 'b', startX: 60, startY: 40, startW: 80, startH: 60 },
    ];
    // Boîte englobante (0,0) → (140,100) ; glisse se jusqu à (280,200) : ×2 sur les deux axes.
    assert.deepEqual(computeResizeFrame(entries, 'se', { x: 280, y: 200 }, false), [
      { id: 'a', x: 0, y: 0, w: 200, h: 100 },
      { id: 'b', x: 60, y: 40, w: 160, h: 120 },
    ], 'facteurs groupe dérivés de la boîte englobante ; top-left de chacun fixe (coin d ancre opposé)');

    // Delta monde fractionnaire → coordonnées ENTIÈRES partout (rendu + PATCH).
    const fractional = computeResizeFrame(entries, 'nw', { x: -90.6, y: -14.3 }, false);
    for (const frame of fractional) {
      assert.ok(Number.isInteger(frame.x) && Number.isInteger(frame.y) && Number.isInteger(frame.w) && Number.isInteger(frame.h),
        `x/y/w/h entiers pour ${frame.id} (${JSON.stringify(frame)})`);
    }
  });

  it('REQ-02 / matrice clamp min : plancher MIN_DIMENSION par axe ET par élément du groupe', () => {
    // Boîte sous le minimum sur les deux axes → frame bornée à 16×16.
    const tiny: ResizeEntry[] = [{ id: 'e', startX: 0, startY: 0, startW: 40, startH: 32 }];
    assert.deepEqual(computeResizeFrame(tiny, 'se', { x: 8.2, y: 3.6 }, false), [{ id: 'e', x: 0, y: 0, w: MIN_DIMENSION, h: MIN_DIMENSION }],
      'glisse vers l intérieur au-delà du plancher → 16×16, miroir du clampDim serveur');

    // Éléments de tailles mêlées : le petit ne descend JAMAIS sous le plancher quand le grand domine la glisse.
    const mixed: ResizeEntry[] = [
      { id: 'grand', startX: 0, startY: 0, startW: 400, startH: 200 },
      { id: 'petit', startX: 10, startY: 150, startW: 30, startH: 20 },
    ];
    // Glisse se jusqu à (80,40) : facteur groupe 0.2 → « petit » tomberait à 6×4 sans plancher.
    const frame = computeResizeFrame(mixed, 'se', { x: 80, y: 40 }, false);
    assert.deepEqual(frame.find((entry) => entry.id === 'grand'), { id: 'grand', x: 0, y: 0, w: 80, h: 40 });
    // Coin d ancre (top-left de chacun) fixe ; le petit est borné au plancher sur les deux axes.
    assert.deepEqual(frame.find((entry) => entry.id === 'petit'), { id: 'petit', x: 10, y: 150, w: MIN_DIMENSION, h: MIN_DIMENSION },
      'élément sous le plancher après échelle : relevé à 16×16 sans déplacer son ancre');

    // Exception Alt documentée (revue ADV-2) : la contrainte dure prime sur le ratio — le plancher
    // reste MIN_DIMENSION même facteur uniforme appliqué.
    const altSqueeze = computeResizeFrame(mixed, 'se', { x: 80, y: 40 }, true);
    assert.deepEqual(altSqueeze.find((entry) => entry.id === 'petit'), { id: 'petit', x: 10, y: 150, w: MIN_DIMENSION, h: MIN_DIMENSION },
      'sous Alt le facteur uniforme conserve les ratios SAUF au plancher : la borne dure du serveur prime');
  });

  it('REQ-02 / matrice clamp max (revue ADV-3) : plafond MAX_DIMENSION répliqué — frame vue strictement fidèle au PATCH aux extrêmes', () => {
    const entries: ResizeEntry[] = [{ id: 'e', startX: 100, startY: 100, startW: 200, startH: 100 }];
    // Glisse démesurée vers l extérieur : bornée à 4096 sur les deux axes, ancre (haut-gauche) intacte.
    assert.deepEqual(
      computeResizeFrame(entries, 'se', { x: 99_999, y: 88_888 }, false),
      [{ id: 'e', x: 100, y: 100, w: MAX_DIMENSION, h: MAX_DIMENSION }],
      'sans plafond le serveur clamerait à 4096 en gardant x/y — l ancre dériverait de tout l excédent',
    );
    // Poignée ouest bornée : la largeur s arrête à 4096 SANS faire dériver l ancre droite (startRight = 300).
    assert.deepEqual(
      computeResizeFrame(entries, 'sw', { x: -99_999, y: 150 }, false),
      [{ id: 'e', x: 300 - MAX_DIMENSION, y: 100, w: MAX_DIMENSION, h: 50 }],
      'l excédent est borné côté frame — le PATCH part exactement avec la géométrie vue (ancre comprise)',
    );

    // Plafond appliqué par axe indépendamment : un axe dans les bornes n est pas touché.
    const oneAxis = computeResizeFrame(entries, 'se', { x: 300, y: 88_888 }, false);
    assert.deepEqual(oneAxis, [{ id: 'e', x: 100, y: 100, w: 200, h: MAX_DIMENSION }]);
  });

  it('REQ-03 : Alt maintenu — facteur uniforme tiré de l axe dominant, proportions d origine conservées', () => {
    const entries: ResizeEntry[] = [{ id: 'e', startX: 100, startY: 100, startW: 200, startH: 100 }];
    // Ratio 2:1. Glisse se très large mais basse (pointer y presque au bord haut) :
    // sans Alt la hauteur s écraserait à ~50 ; avec Alt le facteur dominant largeur conserve 2:1.
    assert.deepEqual(
      computeResizeFrame(entries, 'se', { x: 500, y: 150 }, true),
      [{ id: 'e', x: 100, y: 100, w: 400, h: 200 }],
      'facteur ×2 uniforme : largeur suit le pointeur (axe dominant), hauteur dérivée du ratio',
    );

    // Axe vertical dominant → c est la hauteur qui tire, la largeur se dérive proportionnellement.
    assert.deepEqual(
      computeResizeFrame(entries, 'se', { x: 300, y: 400 }, true),
      [{ id: 'e', x: 100, y: 100, w: 600, h: 300 }],
      'facteur ×3 uniforme tiré de la hauteur ; coin d ancre (haut-gauche) toujours fixe',
    );

    // Multi-éléments : CHACUN conserve son propre ratio sous le facteur uniforme.
    const mixed: ResizeEntry[] = [
      { id: 'carre', startX: 0, startY: 0, startW: 100, startH: 100 },
      { id: 'large', startX: 200, startY: 0, startW: 300, startH: 60 }, // ratio 5:1
    ];
    const frame = computeResizeFrame(mixed, 'se', { x: 780, y: 90 }, true);
    const carre = frame.find((entry) => entry.id === 'carre')!;
    const large = frame.find((entry) => entry.id === 'large')!;
    assert.equal(carre.w / carre.h, 100 / 100, 'carré : ratio 1:1 conservé sous Alt');
    // Tolérance : le rendu entier arrondit chaque axe à ±0.5 px — le ratio reste celui d'origine.
    assert.ok(Math.abs(large.w / large.h - 300 / 60) < 0.05, `rectangle 5:1 quasi conserve (${large.w}×${large.h})`);
    // Sans Alt le même geste écrase les axes indépendamment — la garde est bien conditionnée par altKey.
    const sansAlt = computeResizeFrame(mixed, 'se', { x: 780, y: 90 }, false);
    assert.ok(sansAlt.find((entry) => entry.id === 'carre')!.w !== sansAlt.find((entry) => entry.id === 'carre')!.h,
      'sans Alt : les deux axes suivent indépendamment leurs facteurs');
  });

  it('REQ-04 / ELN-1 (matrice) : commitGroupResize patche {x,y,w,h} par élément — premier refus → arrêt, persisted = préfixe', async () => {
    const frames = [
      { id: 'a', x: 0, y: 0, w: 200, h: 160 },
      { id: 'b', x: 150, y: 10, w: 120, h: 80 },
      { id: 'c', x: 400, y: 0, w: 300, h: 120 },
    ];

    // Chemin nominal : le PATCH porte EXACTEMENT la géométrie de la frame (contrat REQ-04 « nouvelles
    // dimensions persistées par le chemin existant » — serveur clampDim 16–4096 déjà en place).
    const geometries = new Map<string, { x: number; y: number; w: number; h: number }>();
    const ok = await commitGroupResize(frames, async (id, geometry) => {
      geometries.set(id, geometry);
      return true;
    });
    assert.deepEqual(ok, { ok: true, persisted: 3 }, 'tous les éléments au serveur');
    assert.deepEqual(geometries.get('b'), { x: 150, y: 10, w: 120, h: 80 });

    // Refus mid-séquence (politique Q1a reprise de commitGroupDrag) : la vue replie le préfixe
    // jamais persisté localement ; les suivants ne sont PAS tentés.
    const attempted: string[] = [];
    const refused = await commitGroupResize(frames, async (id) => {
      attempted.push(id);
      return id !== 'b';
    });
    assert.equal(refused.ok, false);
    assert.deepEqual(attempted, ['a', 'b'], "'c' n'est PAS tenté après le refus sur 'b'");
    assert.equal(refused.persisted, 1, "'a' patché avant le refus ; la vue restaure b et c depuis l'instantané (ELN-1)");

    // Premier élément refusé : personne n est persisté → rollback complet côté vue.
    const first = await commitGroupResize(frames, async () => false);
    assert.deepEqual(first, { ok: false, persisted: 0 });
  });
});

/** epic-cadre (story 1 — REQ-04/REQ-05) — « frame » rejoint l'union des outils armables avec le
 *  raccourci F libre ; même cycle de vie à usage unique que les formes (consommé au relâcher du
 *  geste ou au clic de posage, retour Sélection). Rendu navigateur : doctrine manuelle existante. */
describe('Cadre — armement F, projetage et consommation', () => {
  const base = { ctrlOrMeta: false, inField: false, selectionSize: 0 };

  it('« f » arme le cadre hors zone de saisie et sans modificateur — comme les autres touches', () => {
    assert.deepEqual(boardKeyAction({ ...base, key: 'f' }), { arm: 'frame' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'F' }), { arm: 'frame' }, 'Maj/CapsLock couvert par .toLowerCase()');
  });

  it('« f » jamais dans une zone de saisie ni avec Ctrl/Meta/Alt — frappe native préservée', () => {
    assert.equal(boardKeyAction({ ...base, inField: true, key: 'f' }), null, 'écrire un f dans un champ ne peut pas armer');
    assert.equal(boardKeyAction({ ...base, ctrlOrMeta: true, key: 'f' }), null);
    assert.equal(boardKeyAction({ ...base, alt: true, key: 'f' }), null, 'Alt/AltGr inclus (claviers FR)');
  });

  it('l armement cadre se projetage en {kind: frame} ; la pose consomme → retour Sélection', () => {
    assert.deepEqual(pendingToolFromArm('frame'), { kind: 'frame' }, 'pas de champ par défaut, comme le commentaire');
    // Usage unique (REQ-01) : tracé relâché OU clic seul — pendingToolAfterPlacement consomme pareil que les formes.
    assert.equal(pendingToolAfterPlacement({ kind: 'frame' }), null);
  });
});

/** epic-cadre story 2 (REQ-02/REQ-03 + revue quick F2) — registre pur des neuf formats figés du menu
 *  Cadre : ordre et absence de licence, dimensions par id, Personnalisé sans taille fixe, lookup
 *  prototypage-sûre. Aucun harnais DOM ToolRail (doctrine manuelle) : TOUTE la logique formats vit ici. */
describe('Cadre — les neuf formats du menu figé', () => {
  it('REQ-02 — ordre exact des neuf entrées, aucune ligne sous licence Miro', () => {
    assert.deepEqual(
      FRAME_FORMATS.map((entry) => [entry.id, entry.label]),
      [
        ['custom', 'Personnalisé'],
        ['a4', 'A4'],
        ['letter', 'Lettre'],
        ['16x9', '16:9'],
        ['4x3', '4:3'],
        ['1x1', '1:1'],
        ['mobile', 'Mobile'],
        ['tablet', 'Tablette'],
        ['desktop', 'Bureau'],
      ],
    );
    assert.equal(FRAME_FORMATS.length, 9, 'le menu est CLOSE par le registre — ni plus ni moins');
    // Never (décision demandeur 2026-12-11) : Diapositives, Diagramme/Engage, Activités Engage,
    // Prototype ne doivent JAMAIS apparaître sous une autre graphie.
    for (const entry of FRAME_FORMATS) {
      assert.doesNotMatch(entry.label, /diapo|slide|diagram|engage|activit|prototyp/i, `« ${entry.label} » est hors périmètre`);
    }
  });

  it('REQ-03 — dimensions monde par id : entiers, proportions papier A4/Lettre vérifiables', () => {
    assert.deepEqual(frameFormatSize('a4'), { w: 595, h: 842 }, 'points ISO 210×297 mm');
    assert.deepEqual(frameFormatSize('letter'), { w: 612, h: 792 }, 'points US Letter 8.5×11 in');
    assert.ok(Math.abs(595 / 842 - 210 / 297) < 1e-3 && Math.abs(612 / 792 - 8.5 / 11) < 1e-3, 'proportions papier conformes');
    assert.deepEqual(frameFormatSize('16x9'), { w: 960, h: 540 }, 'aligné FRAME_DEFAULTS serveur story 1 (INV-C1)');
    for (const [id, size] of [['4x3', { w: 800, h: 600 }], ['1x1', { w: 720, h: 720 }], ['mobile', { w: 390, h: 844 }], ['tablet', { w: 820, h: 1180 }], ['desktop', { w: 1280, h: 800 }]] as const) {
      assert.deepEqual(frameFormatSize(id), size);
    }
    for (const entry of FRAME_FORMATS) {
      const size = frameFormatSize(entry.id);
      if (size !== null) assert.ok(Number.isInteger(size.w) && Number.isInteger(size.h) && size.w > 0 && size.h > 0, `« ${entry.label} » : dimensions monde entières positives`);
    }
  });

  it('Personnalisé — pas de taille fixe ; le geste libre story 1 reste la règle', () => {
    assert.equal(frameFormatSize('custom'), null, 'clic = gabarit standard, tracé drag = taille tracée');
  });

  it('revue quick F2 — lookup prototypage-sûre : ids hérités → null, jamais NaN', () => {
    const inherited = ['constructor', 'toString', '__proto__', 'hasOwnProperty'] as string[];
    for (const id of inherited) {
      assert.equal(frameFormatSize(id as FrameFormatId), null, `« ${id} » hérité d’Object.prototype doit retourner null`);
    }
    assert.equal(frameFormatSize('inconnu' as FrameFormatId), null, 'un id jamais deviné');
    assert.equal(frameFormatSize(undefined), null);
    assert.equal(frameFormatSize(null), null);
  });

  it('REQ-03 — le choix de tuile arme avec son format ; l’armement nu du chemin F reste sans champ', () => {
    for (const { id } of FRAME_FORMATS) {
      assert.deepEqual(pendingToolFromFrameFormat(id), { kind: 'frame', format: id }, `choix « ${id} » porte son format`);
      // Usage unique conservé : un cadre armé avec format se consomme pareil que le nu.
      assert.equal(pendingToolAfterPlacement({ kind: 'frame', format: id }), null);
    }
    // REQ-01 gelé (revue quick F1) : l’armement produit par la touche F / le segment est NU — aucun
    // champ format ; seul un choix de tuile arme. deepStrictEqual (assert/strict) échouerait déjà sur
    // une clé « format » présente avec undefined.
    assert.deepEqual(pendingToolFromArm('frame'), { kind: 'frame' });
    assert.equal(Object.hasOwn(pendingToolFromArm('frame') ?? {}, 'format'), false);
  });
});

// ---------- epic-cadre story 3 (REQ-06/REQ-09..REQ-11) : le cadre devient un PORTAGE ----------

describe('Cadre — attachement à la pose (planFrameAttach, REQ-09 / REQ-06 EDGE_CASE)', () => {
  it('couverture ENTIÈRE vs partielle : seuls les entièrement couverts rejoignent', () => {
    const frame: Rect = { x: 100, y: 100, w: 400, h: 300 };
    const plan = planFrameAttach(
      [
        { id: 'dedans', type: 'shape', x: 120, y: 120, w: 100, h: 80 }, // entièrement couvert
        { id: 'a-moitie', type: 'text', x: 350, y: 200, w: 200, h: 40 }, // chevauche le bord droit → PARTIEL
        { id: 'loin', type: 'sticky', x: 900, y: 900, w: 100, h: 100 },
      ],
      frame,
    );
    assert.deepEqual(plan.memberIds, ['dedans'], 'seule la couverture TOTALE attache — ni bord effleuré, ni hors zone');
  });

  it('rectFullyContains — chaque bord est discriminé isolément (intervalles fermés)', () => {
    const frame: Rect = { x: 100, y: 100, w: 200, h: 200 };
    assert.ok(rectFullyContains(frame, { x: 100, y: 100, w: 200, h: 200 }), 'bord à bord → couvert');
    assert.ok(!rectFullyContains(frame, { x: 99, y: 100, w: 200, h: 200 }), 'un pixel dépassé à gauche → PARTIEL');
    assert.ok(!rectFullyContains(frame, { x: 100, y: 100, w: 201, h: 200 }), 'un pixel dépassé à droite → PARTIEL');
    assert.ok(!rectFullyContains(frame, { x: 100, y: 99, w: 100, h: 100 }), 'dépassement haut → PARTIEL');
    assert.ok(!rectFullyContains(frame, { x: 250, y: 250, w: 100, h: 100 }), 'coin qui déborde en bas-droite → PARTIEL');
    const plan = planFrameAttach(
      [
        { id: 'entier', type: 'shape', x: 110, y: 110, w: 80, h: 80 },
        { id: 'debord-gauche', type: 'shape', x: 95, y: 110, w: 80, h: 80 }, // partiellement hors cadre
      ],
      frame,
    );
    assert.deepEqual(plan.memberIds, ['entier'], 'l’intersection partielle n’attache JAMAIS (Design Notes story 3)');
  });

  it('story 5 (REQ-15) : les frames couvertes rejoignent comme membres — la garde plate est levée', () => {
    const frame: Rect = { x: 0, y: 0, w: 1000, h: 800 };
    const plan = planFrameAttach(
      [
        { id: 'cadre-interieur', type: 'frame', x: 50, y: 50, w: 100, h: 100 },
        { id: 'libre', type: 'sticky', x: 200, y: 200, w: 100, h: 100 },
      ],
      frame,
    );
    assert.deepEqual(plan.memberIds, ['cadre-interieur', 'libre'], 'le cadre couvert rejoint comme un autre membre (garde story 3 levée)');
    assert.equal(plan.lockNote, null, 'aucun verrou → aucun toast parasite');
  });

  it('story 5 (REQ-16) : pose sous Ctrl — frames exclues silencieusement, membres non-frames intacts', () => {
    const frame: Rect = { x: 0, y: 0, w: 1000, h: 800 };
    const plan = planFrameAttach(
      [
        { id: 'cadre-interieur', type: 'frame', x: 50, y: 50, w: 100, h: 100 },
        { id: 'libre', type: 'sticky', x: 200, y: 200, w: 100, h: 100 },
      ],
      frame,
      { excludeFrames: true }, // superposition pure — aucun rattachement de frame pour CE geste.
    );
    assert.deepEqual(plan.memberIds, ['libre'], 'seuls les non-frames suivent sous Ctrl ; le cadre couvert ne rejoint PAS');
    assert.equal(plan.lockNote, null, 'l’exclusion d’un frame sous Ctrl n’est PAS un verrou — jamais citée au toast');
  });

  it('story 5 (REQ-15) : frame couverte VERROUILLÉE exclue avec la note nommée agrégée (INV-C2)', () => {
    const plan = planFrameAttach(
      [
        { id: 'cadre-protege-alice', type: 'frame', x: 30, y: 30, w: 80, h: 60, lockLevel: 'protected', lockedBy: 'alice' },
        { id: 'libre-a', type: 'shape', x: 200, y: 200, w: 40, h: 40 },
      ],
      { x: 0, y: 0, w: 500, h: 500 },
    );
    assert.deepEqual(plan.memberIds, ['libre-a'], 'seuls les déverrouillés rejoignent — verrous compris pour LES FRAMES');
    assert.match(plan.lockNote ?? '', /alice/, 'la frame verrouillée laissée dehors est NOMMÉE au toast — jamais muet');
  });

  it('verrous exclus avec note agrégée nommée ; déverrouillés seuls → pas de note', () => {
    const frame: Rect = { x: 0, y: 0, w: 500, h: 500 };
    const protege = planFrameAttach(
      [
        { id: 'libre-a', type: 'shape', x: 10, y: 10, w: 40, h: 40 },
        { id: 'protege-alice', type: 'sticky', x: 60, y: 60, w: 40, h: 40, lockLevel: 'protected', lockedBy: 'alice' },
        { id: 'simple-bob', type: 'text', x: 120, y: 120, w: 40, h: 20, lockLevel: 'simple', lockedBy: 'bob' },
      ],
      frame,
    );
    assert.deepEqual(protege.memberIds, ['libre-a'], 'seuls les déverrouillés rejoignent (INV-C2)');
    assert.match(protege.lockNote ?? '', /alice/);
    assert.match(protege.lockNote ?? '', /bob/);
    assert.match(protege.lockNote ?? '', /laissé\(s\) hors du cadre/, 'note nommée agrégée des exclusions');

    const libre = planFrameAttach([{ id: 'a', type: 'shape', x: 10, y: 10, w: 40, h: 40 }], frame);
    assert.deepEqual(libre.memberIds, ['a']);
    assert.equal(libre.lockNote, null, 'aucun verrou → aucun toast (jamais de bruit parasite)');

    // Verrou sans poseur connu → repli « — » (calque planGroupDrag / matrice INV-2).
    const anonyme = planFrameAttach(
      [{ id: 'anonyme', type: 'shape', x: 10, y: 10, w: 40, h: 40, lockLevel: 'simple' }],
      frame,
    );
    assert.equal(anonyme.lockNote?.includes('—'), true);
  });

  it('REQ-06 EDGE_CASE — sélection protégée uniquement : cibles vides MAIS note émise (jamais muet)', () => {
    const plan = planFrameAttach(
      [{ id: 'fige', type: 'shape', x: 120, y: 120, w: 80, h: 60, lockLevel: 'protected', lockedBy: 'cedric' }],
      { x: 100, y: 100, w: 400, h: 300 },
    );
    assert.deepEqual(plan.memberIds, [], 'le cadre se pose mais rien n’attache');
    assert.match(plan.lockNote ?? '', /cedric/, 'le toast nommé explique l’exclusion — jamais d’échec muet');
  });

  it('rien de couvert → plan vide sans note', () => {
    const plan = planFrameAttach([{ id: 'loin', type: 'shape', x: 900, y: 900, w: 40, h: 40 }], { x: 100, y: 100, w: 200, h: 200 });
    assert.deepEqual(plan.memberIds, []);
    assert.equal(plan.lockNote, null);
  });
});

describe('Cadre — portage : expansion des cibles (withFrameMembers, REQ-10 / REQ-11)', () => {
  it('expansion MONO : un cadre sélectionné emporte ses membres déclarés', () => {
    const elements = [
      { id: 'cadre', type: 'frame' as const },
      { id: 'bloc-a', type: 'shape' as const, frameId: 'cadre' },
      { id: 'bloc-b', type: 'sticky' as const, frameId: 'cadre' },
    ];
    assert.deepEqual([...withFrameMembers(elements, new Set(['cadre']))].sort(), ['bloc-a', 'bloc-b', 'cadre']);
  });

  it('expansion MULTI : deux cadres sélectionnés portent chacun leurs membres, doublons déduits', () => {
    const elements = [
      { id: 'f1', type: 'frame' as const },
      { id: 'f2', type: 'frame' as const },
      { id: 'm1', type: 'shape' as const, frameId: 'f1' },
      { id: 'm2', type: 'text' as const, frameId: 'f2' },
    ];
    // m1 explicitement sélectionné ET membre de f1 : il n'apparaît qu'une fois.
    assert.deepEqual([...withFrameMembers(elements, new Set(['f1', 'f2', 'm1']))].sort(), ['f1', 'f2', 'm1', 'm2']);
  });

  it('sans cadre dans la sélection : expansion neutre (le glisser d’un membre ne porte rien d’autre)', () => {
    const elements = [
      { id: 'cadre', type: 'frame' as const },
      { id: 'm1', type: 'shape' as const, frameId: 'cadre' },
    ];
    assert.deepEqual([...withFrameMembers(elements, new Set(['m1']))], ['m1'], 'le cadre parent ne suit PAS le membre');
    // Sélection sans aucun élément de cadre : ensemble rendu identique.
    assert.deepEqual([...withFrameMembers(elements, new Set())], []);
  });

  it('REQ-11 — pointeur FANTÔME ignoré : aucun crash, aucun déplacement parasite', () => {
    const elements = [
      { id: 'orphelin', type: 'shape' as const, frameId: 'cadre-supprime' }, // cadre déjà parti côté serveur
      { id: 'sans-parent', type: 'shape' as const },
      { id: 'cadre', type: 'frame' as const },
    ];
    // Sélectionner le survivant ne fait rien ; un élément sans frameId non plus.
    assert.deepEqual([...withFrameMembers(elements, new Set(['cadre']))], ['cadre']);
    assert.deepEqual([...withFrameMembers(elements, new Set(['sans-parent', 'cadre-supprime']))].sort(), ['cadre-supprime', 'sans-parent'], 'l’id fantôme sélectionné passe tel quel, sans élargir');
    // frameId non chaîne (null/absent) : ignoré silencieusement.
    const bruite = [
      { id: 'nul', type: 'shape' as const, frameId: null },
      ...elements,
    ];
    assert.deepEqual([...withFrameMembers(bruite, new Set(['cadre']))], ['cadre']);
  });

  it('story 5 (REQ-15) : les frames rejoignent le portage comme membres — expansion transitive 3 niveaux', () => {
    // f1 → f2 (frame membre) → m-sous-f2 : porter f1 emporte TOUTE la branche, à toute profondeur.
    const elements = [
      { id: 'f1', type: 'frame' as const },
      { id: 'f2', type: 'frame' as const, frameId: 'f1' },
      { id: 'm-sous-f2', type: 'shape' as const, frameId: 'f2' },
    ];
    assert.deepEqual([...withFrameMembers(elements, new Set(['f1']))].sort(), ['f1', 'f2', 'm-sous-f2'],
      'le portage emporte descendants ET cadres imbriqués — BFS transitif, pas seulement un niveau');
  });

  it('story 5 : fantôme au MILIEU de la chaîne — le sous-arbre orphelin ne traîne personne', () => {
    // f2 (frame) pointe sur un cadre DÉJÀ supprimé (fantôme) ; m-orphelin pointe f2. Porter f1 ne doit
    // rien élargir au-delà de sa branche réelle — le fantôme ne cible jamais un cadre porté (REQ-11).
    const elements = [
      { id: 'f1', type: 'frame' as const },
      { id: 'm-direct', type: 'shape' as const, frameId: 'f1' },
      { id: 'f2-suiveur-fantome', type: 'frame' as const, frameId: 'cadre-supprime' }, // parent disparu du board
      { id: 'm-orphelin', type: 'shape' as const, frameId: 'f2-suiveur-fantome' },
    ];
    assert.deepEqual([...withFrameMembers(elements, new Set(['f1']))].sort(), ['f1', 'm-direct'],
      'la branche orpheline du fantôme ne rejoint PAS le portage — aucun déplacement parasite');
  });

  it('story 5 : chaîne CYCLIQUE corrompue — le BFS s’arrête proprement (anti-boucle par frames traitées)', () => {
    const elements = [
      { id: 'f1', type: 'frame' as const, frameId: 'f2' }, // corruption résiduelle : f1 ↔ f2
      { id: 'f2', type: 'frame' as const, frameId: 'f1' },
    ];
    assert.deepEqual([...withFrameMembers(elements, new Set(['f1']))].sort(), ['f1', 'f2'],
      'chaque frame étendue UNE seule fois — le cycle ne tourne jamais à l’infini');
  });

  it('story 5 + INV-C2 : portage 3 niveaux avec verrous autrui laissés immobiles, note nommée par niveau', () => {
    // Le portage étend l’ENSEMBLE ; la partition verrous reste celle de planGroupDrag (INV-C1/C2).
    const elements = [
      { id: 'f-grand', type: 'frame' as const },
      { id: 'f-milieu', type: 'frame' as const, frameId: 'f-grand' },
      { id: 'm-profond', type: 'shape' as const, frameId: 'f-milieu' },
    ];
    const dragged = [
      { id: 'f-grand', x: 0, y: 0 },
      { id: 'f-milieu', x: 50, y: 50 },
      { id: 'm-profond', x: 60, y: 60 },
    ];
    const idsToMove = withFrameMembers(elements, new Set(['f-grand']));
    assert.deepEqual([...idsToMove].sort(), ['f-grand', 'f-milieu', 'm-profond'], 'les trois niveaux portent d’un seul geste');
    // Verrous autrui SUR chaque niveau : la partition planGroupDrag laisse immobiles et nomme au toast.
    const avecVerrous = dragged.map((entry) => {
      if (entry.id === 'f-milieu') return { ...entry, lockLevel: 'simple', lockedBy: 'Cedric' };
      if (entry.id === 'm-profond') return { ...entry, lockLevel: 'protected', lockedBy: 'Sam' };
      return entry;
    });
    const plan = planGroupDrag(avecVerrous, idsToMove);
    assert.deepEqual(plan.moving.map((entry) => entry.id), ['f-grand'], 'seul le déverrouillé avance ; verrous laissés en place à CHAQUE niveau');
    assert.match(plan.lockNote ?? '', /Cedric/);
    assert.match(plan.lockNote ?? '', /Sam/, 'les deux poseurs sont nommés — jamais d’échec muet (INV-C2)');
  });
});

/** epic-cadre story 4 (REQ-12 / REQ-13) — le cadre rejoint l'ensemble redimensionnable au ratio libre ;
 *  les verrous gardent la doctrine agrégée nommée ; « resize ≠ portage » : le chemin n'étend JAMAIS ses
 *  membres ; et l'entrée « ratio » de la barre se calcule en pur (largeur conservée, h dérivé, bornes
 *  répliquées). Rendu navigateur des poignées sur cadre + gestes pointeur : doctrine manuelle
 *  docs/manual-tests.md (section epic-cadre story 4) ; ici on ne prouve que la logique pure. */
/** epic-cadre story 5 (REQ-15/REQ-16) — cible pure d'imbrication au dépôt : couverture ENTIÈRE, le plus
 *  profond gagne, Ctrl → superposition pure ; les ids du geste et les cibles verrouillées sont exclus. */
describe('Cadre — cible d’imbrication au dépôt (planFrameNestTarget, story 5)', () => {
  const nestEl = (
    id: string,
    x: number, y: number, w: number, h: number,
    frameId?: string | null,
    lockLevel = 'none',
  ) => ({ id, type: 'frame' as const, x, y, w, h, frameId: frameId ?? null, lockLevel });

  it('couverture ENTIÈRE seulement — un chevauchement partiel ne cible jamais (règle de membranse réutilisée)', () => {
    const elements = [nestEl('grand', 0, 0, 1000, 800)];
    assert.equal(planFrameNestTarget(elements, { x: 50, y: 50, w: 200, h: 150 }, { excludeIds: new Set(), ctrlKey: false }), 'grand');
    // Un pixel dehors → pas de couverture entière → aucune cible.
    assert.equal(planFrameNestTarget(elements, { x: -1, y: 50, w: 200, h: 150 }, { excludeIds: new Set(), ctrlKey: false }), null);
    // Bord à bord (intervalles fermés) → couvert.
    assert.equal(planFrameNestTarget(elements, { x: 0, y: 0, w: 1000, h: 800 }, { excludeIds: new Set(), ctrlKey: false }), 'grand');
  });

  it('le PLUS PROFOND gagne — le déposé entre dans l’imbriqué le plus spécifique (effet Miro attendu)', () => {
    // deux cadres contiennent la boîte : le premier niveau ET l'imbriqué — profondeur 1 > 0.
    const elements = [
      nestEl('parent', 0, 0, 2000, 1500),
      nestEl('enfant', 100, 100, 400, 300, 'parent'),
      nestEl('petit-enfant', 120, 120, 200, 160, 'enfant'), // profondeur 2 — ne contient PAS la boîte ici
    ];
    assert.equal(
      planFrameNestTarget(elements, { x: 130, y: 130, w: 80, h: 60 }, { excludeIds: new Set(), ctrlKey: false }),
      'petit-enfant',
      'la cible la plus profonde contenante gagne sur parent ET enfant',
    );
    // La boîte déborde du petit-enfant (bord droit à 320) mais tient dans « enfant » : la profondeur
    // retombe sur le contenant le plus profond ENCORE entier — « enfant », pas « parent ».
    assert.equal(
      planFrameNestTarget(elements, { x: 150, y: 130, w: 200, h: 60 }, { excludeIds: new Set(), ctrlKey: false }),
      'enfant',
    );
  });

  it('profondeur égale — le PREMIER trouvé dans la liste gagne (ordre d’éléments)', () => {
    const elements = [
      nestEl('premier', 0, 0, 500, 500),
      // Pointeur vers un cadre ABSENT de la liste (fantôme) : la remontée s'arrête AVANT le comptage
      // — « second » reste à profondeur 0 comme « premier », donc l'ordre d'éléments tranche.
      nestEl('second', 20, 20, 300, 300, 'fantome-absent'),
    ];
    assert.equal(
      planFrameNestTarget(elements, { x: 30, y: 30, w: 40, h: 40 }, { excludeIds: new Set(), ctrlKey: false }),
      'premier',
      'à profondeur égale le premier trouvé reste — aucun arbitrage géographique implicite',
    );
  });

  it('self-exclusion : soi-même et les membres du geste ne sont JAMAIS des cibles (jamais de cycle côté client)', () => {
    const elements = [nestEl('moi', 0, 0, 500, 500), nestEl('mon-enfant-imbrique', 10, 10, 200, 160, 'moi')];
    assert.equal(
      planFrameNestTarget(elements, { x: 20, y: 20, w: 50, h: 40 }, { excludeIds: new Set(['moi', 'mon-enfant-imbrique']), ctrlKey: false }),
      null,
      'les deux contenants sont les ids du geste — exclus silencieusement, aucune cible → aucun PATCH',
    );
  });

  it('REQ-16 : Ctrl maintenu → null sans scan, même avec une couverture entière évidente', () => {
    const elements = [nestEl('grand', 0, 0, 1000, 800)];
    assert.equal(planFrameNestTarget(elements, { x: 50, y: 50, w: 200, h: 150 }, { excludeIds: new Set(), ctrlKey: true }), null);
  });

  it('cible VERROUILLÉE ignorée silencieusement — on retombe sur le contenant déverrouillé au-dessus', () => {
    const elements = [
      nestEl('parent-libre', 0, 0, 2000, 1500),
      nestEl('enfant-protege', 100, 100, 400, 300, 'parent-libre', 'protected'), // verrou autrui
    ];
    assert.equal(
      planFrameNestTarget(elements, { x: 130, y: 130, w: 80, h: 60 }, { excludeIds: new Set(), ctrlKey: false }),
      'parent-libre',
      'le dépôt n’est pas un déplacement du cadre verrouillé : il l’ignore et vise le niveau au-dessus',
    );
  });

  it('planFrameNestDepths — profondeurs par id : implémentation unique du tri de rendu, anti-boucle incluse', () => {
    const elements = [
      nestEl('parent', 0, 0, 2000, 1500),
      nestEl('enfant', 100, 100, 400, 300, 'parent'),
      { id: 'forme-libre', type: 'shape' as const, frameId: null }, // non-frame : profondeur 0, sans effet.
    ];
    const depths = planFrameNestDepths(elements);
    assert.equal(depths.get('parent'), 0, 'premier niveau');
    assert.equal(depths.get('enfant'), 1, 'un parent remonté → profondeur 1 ; le tri de rendu consomme ces clés sans recalcul');
    // Cycle corrompu : chaque chaîne s'arrête proprement, aucune profondeur infinie.
    const cycliques = planFrameNestDepths([
      { id: 'a', type: 'frame' as const, frameId: 'b' },
      { id: 'b', type: 'frame' as const, frameId: 'a' },
    ]);
    assert.equal(cycliques.get('a'), 1, 'la remontée s’arrête au set vu — un niveau compté puis break');
  });

  it('aucun contenant déverrouillé → null (pose ou dépôt en superposition libre)', () => {
    const elements = [nestEl('loin', 9000, 9000, 500, 500)];
    assert.equal(planFrameNestTarget(elements, { x: 100, y: 100, w: 200, h: 150 }, { excludeIds: new Set(), ctrlKey: false }), null);
    // Les non-frames ne sont jamais des cibles d'imbrication.
    assert.equal(
      planFrameNestTarget([{ id: 'forme', type: 'shape' as const, x: 0, y: 0, w: 800, h: 600 }], { x: 50, y: 50, w: 100, h: 80 }, { excludeIds: new Set(), ctrlKey: false }),
      null,
    );
  });
});

describe('Cadre — ajuster et supprimer sans perdre son contenu (epic-cadre story 4)', () => {
  function resEl(id: string, type: string, x: number, y: number, w: number, h: number, lockLevel = 'none', lockedBy: string | null = null) {
    return { id, type, x, y, w, h, lockLevel, lockedBy };
  }

  it('REQ-12 — cadre déverrouillé sélectionné = cible du resize, au ratio libre (pas de carré verrouillé)', () => {
    const elements = [resEl('cadre', 'frame', 10.6, -2.4, 959.7, 539.8)];
    const plan = planGroupResize(elements, new Set(['cadre']));
    assert.deepEqual(plan.entries, [{ id: 'cadre', startX: 11, startY: -2, startW: 960, startH: 540 }],
      'le cadre porte désormais des poignées — départ arrondi (« coordonnées monde entières »)');
    assert.equal(plan.entries[0].lockedAspect ?? false, false,
      'aucune politique supplémentaire pour le cadre : ratio libre comme l’image (congé sticky/emoji écarté)');
    assert.equal(plan.lockNote, null);
  });

  it('INV-C2 — cadre verrouillé exclu et nommé au toast dans une sélection mixte ; les co-sélectionnés suivent', () => {
    const elements = [
      resEl('cadre-libre', 'frame', 0, 0, 960, 540),
      resEl('cadre-allez', 'frame', 1200, 0, 800, 600, 'protected', 'cedric'),
      resEl('s1', 'shape', 300, 50, 120, 80),
    ];
    const plan = planGroupResize(elements, new Set(['cadre-libre', 'cadre-allez', 's1']));
    assert.deepEqual(plan.entries.map((entry) => entry.id), ['cadre-libre', 's1'], 'le cadre verrouillé ne bouge pas pendant le geste');
    assert.match(plan.lockNote ?? '', /cedric/, 'la sélection mixte agrège et NOMME son poseur — jamais muet (INV-C2)');
  });

  it('« resize ≠ portage » — sélectionner un cadre n ajoute JAMAIS ses membres au plan de resize', () => {
    const elements = [
      resEl('cadre', 'frame', 100, 100, 960, 540),
      // Membres déclarés par pointeur (story 3) : le chemin resize ne les expansionne pas — l’appartenance
      // se décide à la pose (REQ-09), rétrécir un cadre n’attache ni ne détache personne.
      { id: 'membre-a', type: 'shape' as const, x: 150, y: 200, w: 80, h: 60, frameId: 'cadre' },
      { id: 'membre-b', type: 'sticky' as const, x: 400, y: 300, w: 120, h: 120, frameId: 'cadre' },
    ];
    const plan = planGroupResize(elements, new Set(['cadre']));
    assert.deepEqual(plan.entries.map((entry) => entry.id), ['cadre'],
      'seul le rectangle du cadre est patché — withFrameMembers reste propre au drag groupé');
    // Géométrie live : le geste ne produit qu UNE frame, les membres hors portée.
    const frames = computeResizeFrame(plan.entries, 'se', { x: 1300, y: 780 }, false);
    assert.deepEqual(frames.map((frame) => frame.id), ['cadre']);
  });

  it('REQ-13 — planFrameRatio : largeur conservée, hauteur dérivée h = round(w / ratio), exactement', () => {
    // Ratios purs du registre story 2 — dimensions « naturelles » exactes.
    assert.deepEqual(planFrameRatio(1024, '16x9'), { w: 1024, h: 576 }, '16:9 pur (registre : 960×540)');
    assert.deepEqual(planFrameRatio(800, '4x3'), { w: 800, h: 600 }, '4:3 pur — largeur conservée telle quelle');
    assert.deepEqual(planFrameRatio(720, '1x1'), { w: 720, h: 720 });
    // Largeur quelconque : h = round(w / ratio), arrondi entier (« coordonnées monde entières »).
    assert.deepEqual(planFrameRatio(853, '4x3'), { w: 853, h: Math.round(853 * 3 / 4) });
    // Bornes MIN/MAX répliquées client : le PATCH part toujours dans le clamp serveur 16–4096.
    assert.deepEqual(planFrameRatio(MIN_DIMENSION, '1x1'), { w: MIN_DIMENSION, h: MIN_DIMENSION }, 'h relevé au plancher, jamais sous 16');
    assert.equal(planFrameRatio(5000, '1x1')!.w, MAX_DIMENSION, 'largeur plafonnée à 4096 comme le clamp serveur');
  });

  it('REQ-13 — ids hors des trois ratios purs refusés (« jamais deviné », lookup prototypage-sûre)', () => {
    for (const id of ['a4', 'mobile', 'custom', '', 'constructor', '__proto__', 'toString']) {
      assert.equal(planFrameRatio(800, id), null, `« ${id} » n est pas un ratio pur du menu — aucun patch émis`);
    }
    assert.deepEqual([...FRAME_RATIO_IDS], ['16x9', '4x3', '1x1'], 'le menu rendu par la barre d actions est exactement ce trio');
  });
});

/** epic-toolbar-contextuel-element S1 — REGISTRE PUR du menu ⋮ : ordre, libellés, raccourcis affichés
 *  et séparateurs verbatim de la capture miro-menu-plus-element-2026-12-12.png (REQ-02/REQ-03). */
describe('pilule contextuelle — registre du menu ⋮ verbatim de la capture (REQ-02/REQ-03)', () => {
  it('REQ-02 : seize entrées au total, dans l ordre exact de la capture', () => {
    assert.equal(CONTEXT_MENU_GROUPS.flat().length, 16, 'les 16 entrées listées verbatim');
    assert.deepEqual(
      CONTEXT_MENU_GROUPS.map((group) => group.map((entry) => entry.label)),
      [
        // Groupe 1 — presse-papiers/sélection (filet relevé après Supprimer).
        ['Copier', 'Copier le lien', "Copier en tant qu'image (PNG)", 'Dupliquer', 'Supprimer'],
        // Groupe 2 — commentaires/styles/contenu (décision Q2=A : commenter + effacer grisées « bientôt »).
        ['Ajouter un commentaire', 'Copier le style', 'Coller le style', 'Effacer le contenu'],
        // Organiser tient seul entre deux filets, rendu encadré propre à la capture.
        ['Organiser'],
        ['Lier', 'Verrouiller', 'Créer un cadre'],
        ['Enregistrer comme modèle', 'Exporter au format .csv (Excel)'],
        ['Info'],
      ],
    );
  });

  it('REQ-02 : séparateurs conformes — six groupes (filets relevés pixel par pixel sur la capture)', () => {
    // Filets après Supprimer · avant et après Organiser · avant Enregistrer comme modèle · avant Info :
    // le nombre de groupements du registre EST la position des filets au rendu.
    assert.equal(CONTEXT_MENU_GROUPS.length, 6, 'six groupes = cinq filets');
    assert.deepEqual(CONTEXT_MENU_GROUPS.map((group) => group.length), [5, 4, 1, 3, 2, 1]);
    // Les identifiants suivent les libellés — ids stables, jamais dérivés d un label.
    assert.deepEqual(
      CONTEXT_MENU_GROUPS.flat().map((entry) => entry.id),
      ['copy', 'copy-link', 'copy-png', 'duplicate', 'delete', 'add-comment', 'copy-style', 'paste-style', 'clear-content', 'organize', 'link', 'lock', 'create-frame', 'save-template', 'export-csv', 'info'],
    );
  });

  it('REQ-03 : raccourcis AFFICHÉS verbatim, casse de la capture comprise (« shift » minuscule)', () => {
    const byId = new Map(CONTEXT_MENU_GROUPS.flat().map((entry) => [entry.id, entry]));
    assert.equal(byId.get('copy')?.shortcut, 'Ctrl + C');
    assert.equal(byId.get('copy-link')?.shortcut, 'Ctrl + Alt + shift + C');
    assert.equal(byId.get('copy-png')?.shortcut, 'Ctrl + shift + C');
    assert.equal(byId.get('duplicate')?.shortcut, 'Ctrl + D');
    assert.equal(byId.get('delete')?.shortcut, 'Delete'); // pas « Suppr » — le libellé de la capture.
    assert.equal(byId.get('add-comment')?.shortcut, undefined, 'pas de combinaison affichée sur la capture');
    assert.equal(byId.get('copy-style')?.shortcut, 'Ctrl + Alt + C');
    assert.equal(byId.get('paste-style')?.shortcut, 'Ctrl + Alt + V'); // grisée dans la capture mais son raccourci reste affiché.
    assert.equal(byId.get('clear-content')?.shortcut, 'Ctrl + Backspace');
    assert.equal(byId.get('organize')?.shortcut, undefined);
    assert.equal(byId.get('link')?.shortcut, 'Alt + Ctrl + K'); // ordre exact de la capture : Alt d abord.
    assert.equal(byId.get('lock')?.shortcut, 'Ctrl + shift + L');
    assert.equal(byId.get('create-frame')?.shortcut, undefined);
    assert.equal(byId.get('save-template')?.shortcut, undefined);
    assert.equal(byId.get('export-csv')?.shortcut, undefined);
    assert.equal(byId.get('info')?.shortcut, undefined);
  });

  it('glyphes verbatim — chevrons « › » (Organiser / Info) et ⓘ (« Enregistrer comme modèle »)', () => {
    const byId = new Map(CONTEXT_MENU_GROUPS.flat().map((entry) => [entry.id, entry]));
    assert.equal(byId.get('organize')?.glyph, 'chevron');
    assert.equal(byId.get('save-template')?.glyph, 'info-circle');
    assert.equal(byId.get('info')?.glyph, 'chevron');
    // Aucune autre entrée ne porte de glyphe sur la capture.
    for (const entry of CONTEXT_MENU_GROUPS.flat()) {
      if (!['organize', 'save-template', 'info'].includes(entry.id)) assert.equal(entry.glyph, undefined, `${entry.label} sans glyphe`);
    }
  });

  it('sous-menu Organiser — cinq entrées verbatim (raccourcis z-order de la capture, chevron calque)', () => {
    assert.deepEqual(ORGANIZER_ENTRIES.map((entry) => entry.label), ['Avancer', 'Mettre au premier plan', 'Reculer', "Mettre à l'arrière-plan", 'Déplacer vers le calque']);
    const byId = new Map(ORGANIZER_ENTRIES.map((entry) => [entry.id, entry]));
    assert.equal(byId.get('forward')?.shortcut, 'shift + PgUp');
    assert.equal(byId.get('to-front')?.shortcut, 'PgUp');
    assert.equal(byId.get('backward')?.shortcut, 'shift + PgDn');
    assert.equal(byId.get('to-back')?.shortcut, 'PgDn');
    assert.equal(byId.get('move-to-layer')?.glyph, 'chevron', '« Déplacer vers le calque › » mène un niveau tiers — chevron seul en S1');
  });
});

/** epic-toolbar-contextuel-element S1 — planner pur du menu ⋮ : câblé/grisé « bientôt » par entrée
 *  et état verrou (REQ-04/REQ-05, REQ-07 / INV-T2). La décision porte sur les états, jamais les effets. */
describe('pilule contextuelle — planner planContextMenu (REQ-04/REQ-05/REQ-07)', () => {
  const stateOf = (plan: ReturnType<typeof planContextMenu>, id: string) => {
    const found = plan.entries.find((entry) => entry.id === id);
    assert.ok(found, `l entrée « ${id} » est au registre`);
    return found!;
  };

  it('M-1 : zéro entrée « bientôt » — les 16 entrées de ⋮ et les 5 d Organiser sont toutes câblées (wired: true)', () => {
    const plan = planContextMenu({ id: 'a', type: 'sticky', lockLevel: 'none' }, 'moi');
    assert.deepEqual(plan.entries.filter((entry) => !entry.wired), []);
    assert.deepEqual(plan.organizer.filter((entry) => !entry.wired), []);
    for (const id of [
      'copy', 'copy-link', 'copy-png', 'duplicate', 'delete',
      'add-comment', 'copy-style', 'clear-content', 'organize',
      'link', 'lock', 'create-frame', 'save-template', 'export-csv', 'info',
    ]) {
      assert.deepEqual(stateOf(plan, id), { id, enabled: true, wired: true }, `${id} câblé actif`);
    }
    // Grisage logique Miro : « Coller le style » est désactivé sans style copié (mais câblé, jamais « bientôt »).
    assert.deepEqual(stateOf(plan, 'paste-style'), { id: 'paste-style', enabled: false, wired: true });
    // Après copie d'un style : « Coller le style » passe actif.
    const withStyle = planContextMenu({ id: 'a', type: 'sticky', lockLevel: 'none' }, 'moi', { hasCopiedStyle: true });
    assert.deepEqual(stateOf(withStyle, 'paste-style'), { id: 'paste-style', enabled: true, wired: true });
    // Sur un type non stylable (cadre) : copy-style et paste-style restent logiquement désactivés.
    const onFrame = planContextMenu({ id: 'f', type: 'frame', lockLevel: 'none' }, 'moi', { hasCopiedStyle: true });
    assert.equal(stateOf(onFrame, 'copy-style').enabled, false);
    assert.equal(stateOf(onFrame, 'paste-style').enabled, false);
    // Sur une image : save-template est logiquement désactivé (wired: true, zéro « bientôt »).
    const onImage = planContextMenu({ id: 'img', type: 'image', lockLevel: 'none' }, 'moi');
    assert.deepEqual(stateOf(onImage, 'save-template'), { id: 'save-template', enabled: false, wired: true });
  });

  it('M-4 : sous-menu Organiser câblé — suit les bornes zOrder et les verrous, calque toujours actif si déverrouillé', () => {
    const middle = planContextMenu({ id: 'b', type: 'sticky', lockLevel: 'none' }, 'moi', {
      zOrder: { canForward: true, canBackward: true },
    });
    assert.equal(middle.organizer.length, 5);
    for (const entry of middle.organizer) {
      assert.deepEqual(entry, { id: entry.id, enabled: true, wired: true });
    }

    const frontOnly = planContextMenu({ id: 'c', type: 'sticky', lockLevel: 'none' }, 'moi', {
      zOrder: { canForward: false, canBackward: true },
    });
    const orgMap = new Map(frontOnly.organizer.map((e) => [e.id, e]));
    assert.equal(orgMap.get('forward')?.enabled, false);
    assert.equal(orgMap.get('to-front')?.enabled, false);
    assert.equal(orgMap.get('backward')?.enabled, true);
    assert.equal(orgMap.get('to-back')?.enabled, true);
    assert.equal(orgMap.get('move-to-layer')?.enabled, true);

    const locked = planContextMenu({ id: 'c', type: 'sticky', lockLevel: 'simple', lockedBy: 'bob' }, 'moi', {
      hasCopiedStyle: true,
      zOrder: { canForward: true, canBackward: true },
    });
    assert.equal(stateOf(locked, 'paste-style').enabled, false, 'Coller le style coupé sous verrou');
    assert.equal(stateOf(locked, 'organize').enabled, false, 'Organiser coupé sous verrou');
    for (const entry of locked.organizer) {
      assert.equal(entry.enabled, false, `${entry.id} coupé sous verrou`);
      assert.equal(entry.wired, true);
    }
  });

  it('REQ-07 / INV-T2 : verrou protégé AUTRUI — Supprimer, Verrouiller, Effacer le contenu et Lier coupés, presse-papiers intacts', () => {
    const plan = planContextMenu({ id: 'a', lockLevel: 'protected', lockedBy: 'alice' }, 'moi');
    assert.deepEqual(plan.lock, { level: 'protected', lockedBy: 'alice', foreignProtected: true });
    assert.equal(stateOf(plan, 'delete').enabled, false, 'miroir du bouton Supprimer désactivé de la pilule');
    assert.equal(stateOf(plan, 'lock').enabled, false);
    assert.equal(stateOf(plan, 'lock').label, undefined);
    assert.equal(stateOf(plan, 'clear-content').enabled, false, 'effacement du contenu coupé sous verrou');
    assert.equal(stateOf(plan, 'link').enabled, false, 'modification du lien coupée sous verrou');
    // Copier/Copier le lien/Dupliquer/Créer un cadre ne mutent pas la source : restent câblés et actifs (REQ-04).
    for (const id of ['copy', 'copy-link', 'duplicate', 'create-frame']) {
      assert.equal(stateOf(plan, id).enabled, true, `${id} inchangé par le verrou autrui`);
    }
  });

  it('INV-T2 : protégé posé par soi-même ou verrou simple — déverrouillable via ⋮ (« Déverrouiller »), clear-content coupé sous verrou', () => {
    // Même partition que planBulkAction : seul le protégé AUTRUI coupe la levée et la suppression (matrice E02).
    const propre = planContextMenu({ id: 'a', lockLevel: 'protected', lockedBy: 'moi' }, 'moi');
    assert.equal(stateOf(propre, 'delete').enabled, true, 'propre protégé : Supprimer actif comme dans la pilule');
    assert.deepEqual(stateOf(propre, 'lock'), { id: 'lock', enabled: true, wired: true, label: 'Déverrouiller' }, 'propre protégé : bascule Déverrouiller active');
    assert.equal(stateOf(propre, 'clear-content').enabled, false, 'clear-content coupé tant que verrouillé');
    assert.equal(stateOf(propre, 'link').enabled, false, 'link coupé tant que verrouillé');
    const simple = planContextMenu({ id: 'a', lockLevel: 'simple', lockedBy: 'bob' }, 'moi');
    assert.equal(stateOf(simple, 'delete').enabled, true, 'verrou simple tiers : réversible par tous');
    assert.deepEqual(stateOf(simple, 'lock'), { id: 'lock', enabled: true, wired: true, label: 'Déverrouiller' }, 'verrou simple : bascule Déverrouiller active');
    assert.equal(stateOf(simple, 'clear-content').enabled, false, 'clear-content coupé sous verrou simple');
  });

  it('l état verrou est résumé au plan (REQ-07 — la pilule reflète l état ; refus nommés conservés E02)', () => {
    assert.deepEqual(planContextMenu({ id: 'a', lockLevel: 'none' }, 'moi').lock, { level: 'none', lockedBy: null, foreignProtected: false });
    assert.deepEqual(
      planContextMenu({ id: 'a', lockLevel: 'simple', lockedBy: null }, 'moi').lock,
      { level: 'simple', lockedBy: null, foreignProtected: false }, // poseur anonyme : repli « — » de la pilule.
    );
  });

  it('invariant du planner : toute ligne est soit câblée+éligible, soit désactivée — jamais l inverse', () => {
    const locks = [undefined, 'simple', 'protected'] as const;
    for (const lockLevel of locks) {
      for (const lockedBy of ['moi', 'alice', null]) {
        const plan = planContextMenu({ id: 'a', lockLevel, lockedBy }, 'moi');
        for (const entry of [...plan.entries, ...plan.organizer]) {
          assert.ok(entry.wired === true || entry.enabled === false, `${entry.id} : une entrée grisée reste désactivée — jamais focusable`);
        }
      }
    }
  });
});

describe('M-4 — tri renderOrder, planZOrderBounds, planZOrder et planMoveToLayerFrames', () => {
  type Stub = { id: string; type: string; lockLevel?: string; payload?: { zIndex?: number | null; frameId?: string | null; title?: string } };
  const applyPatches = (list: Stub[], patches: ReturnType<typeof planZOrder>): Stub[] => {
    const byId = new Map(patches.map((p) => [p.id, p.afterZ]));
    return list.map((el) =>
      byId.has(el.id) ? { ...el, payload: { ...(el.payload ?? {}), zIndex: byId.get(el.id) } } : el,
    );
  };

  it('sortElementsForRender garde toujours les cadres sous les non-cadres et trie par zIndex puis ordre stable', () => {
    const items: Stub[] = [
      { id: 's1', type: 'sticky', payload: { zIndex: 2 } },
      { id: 'f-outer', type: 'frame', payload: { zIndex: 10 } },
      { id: 's2', type: 'sticky', payload: { zIndex: -1 } },
      { id: 'f-inner', type: 'frame', payload: { frameId: 'f-outer', zIndex: -5 } },
      { id: 's3', type: 'sticky', payload: {} },
    ];
    assert.deepEqual(
      sortElementsForRender(items).map((el) => el.id),
      ['f-outer', 'f-inner', 's2', 's3', 's1'],
    );
  });

  it('planZOrderBounds et planZOrder gèrent pas unitaire (forward/backward) et extrêmes (to-front/to-back) avec égalités zIndex', () => {
    let items: Stub[] = [
      { id: 'a', type: 'sticky', payload: {} },
      { id: 'b', type: 'sticky', payload: {} },
      { id: 'c', type: 'sticky', payload: {} },
    ];
    assert.deepEqual(planZOrderBounds(items, 'a'), { canForward: true, canBackward: false });
    assert.deepEqual(planZOrderBounds(items, 'b'), { canForward: true, canBackward: true });
    assert.deepEqual(planZOrderBounds(items, 'c'), { canForward: false, canBackward: true });

    // Avancer 'a' d'un cran : [a, b, c] → [b, a, c].
    const p1 = planZOrder(items, 'a', 'forward');
    assert.ok(p1.length >= 1);
    items = applyPatches(items, p1);
    assert.deepEqual(sortElementsForRender(items).map((e) => e.id), ['b', 'a', 'c']);

    // Mettre 'b' au premier plan : [b, a, c] → [a, c, b].
    const p2 = planZOrder(items, 'b', 'to-front');
    assert.equal(p2.length, 1);
    assert.equal(p2[0].beforeZ, null);
    items = applyPatches(items, p2);
    assert.deepEqual(sortElementsForRender(items).map((e) => e.id), ['a', 'c', 'b']);

    // Reculer 'b' d'un cran : [a, c, b] → [a, b, c].
    const p3 = planZOrder(items, 'b', 'backward');
    items = applyPatches(items, p3);
    assert.deepEqual(sortElementsForRender(items).map((e) => e.id), ['a', 'b', 'c']);

    // Mettre 'c' à l'arrière-plan : [a, b, c] → [c, a, b].
    const p4 = planZOrder(items, 'c', 'to-back');
    items = applyPatches(items, p4);
    assert.deepEqual(sortElementsForRender(items).map((e) => e.id), ['c', 'a', 'b']);
  });

  it('planZOrder ne patche jamais un élément verrouillé (cible ou pair voisin)', () => {
    const items: Stub[] = [
      { id: 'a', type: 'sticky', payload: {} },
      { id: 'b', type: 'sticky', lockLevel: 'protected', payload: {} },
      { id: 'c', type: 'sticky', lockLevel: 'protected', payload: {} },
    ];
    assert.deepEqual(planZOrder(items, 'b', 'forward'), [], 'cible verrouillée = aucun patch');
    const patches = planZOrder(items, 'a', 'forward');
    assert.ok(patches.length >= 1);
    assert.ok(patches.every((p) => p.id === 'a'), 'aucun pair verrouillé touché');
    assert.deepEqual(sortElementsForRender(applyPatches(items, patches)).map((e) => e.id), ['b', 'c', 'a']);
  });

  it('planMoveToLayerFrames liste les cadres déverrouillés, marque le courant et exclut soi-même et ses descendants', () => {
    const items: Stub[] = [
      { id: 'f1', type: 'frame', payload: { title: 'Sprint 1' } },
      { id: 'f2', type: 'frame', payload: { frameId: 'f1', title: 'Sous-cadre' } },
      { id: 'f3', type: 'frame', lockLevel: 'simple', payload: { title: 'Verrouillé' } },
      { id: 'f4', type: 'frame', payload: {} },
      { id: 's1', type: 'sticky', payload: { frameId: 'f1' } },
    ];
    assert.deepEqual(planMoveToLayerFrames(items, 's1'), [
      { id: 'f1', title: 'Sprint 1', current: true },
      { id: 'f2', title: 'Sous-cadre', current: false },
      { id: 'f4', title: 'Cadre sans titre', current: false },
    ]);
    // Pour f1 : exclut f1 (soi-même), f2 (descendant) et f3 (verrouillé) -> seul f4 reste.
    assert.deepEqual(planMoveToLayerFrames(items, 'f1'), [
      { id: 'f4', title: 'Cadre sans titre', current: false },
    ]);
  });
});

describe('M-2 / M-3 / M-4 — nouveaux raccourcis Miro dans boardKeyAction', () => {
  it('Ctrl+Alt+C/V (style), Ctrl+Shift+C (PNG) et PgUp/PgDn (+Shift) fonctionnent hors champ et préservent CapsLock & Ctrl+PgUp', () => {
    assert.equal(boardKeyAction({ key: 'c', ctrlOrMeta: true, alt: true, inField: false, selectionSize: 1 }), 'copy-style');
    assert.equal(boardKeyAction({ key: 'v', ctrlOrMeta: true, alt: true, inField: false, selectionSize: 1 }), 'paste-style');
    assert.equal(boardKeyAction({ key: 'C', ctrlOrMeta: true, shift: true, inField: false, selectionSize: 1 }), 'copy-png');
    assert.equal(boardKeyAction({ key: 'PageUp', ctrlOrMeta: false, inField: false, selectionSize: 1 }), 'z-front');
    assert.equal(boardKeyAction({ key: 'PageUp', ctrlOrMeta: false, shift: true, inField: false, selectionSize: 1 }), 'z-forward');
    assert.equal(boardKeyAction({ key: 'PageDown', ctrlOrMeta: false, inField: false, selectionSize: 1 }), 'z-back');
    assert.equal(boardKeyAction({ key: 'PageDown', ctrlOrMeta: false, shift: true, inField: false, selectionSize: 1 }), 'z-backward');
    // Dans un champ éditable ou avec Ctrl+PgUp (onglets navigateur) : jamais détourné.
    assert.equal(boardKeyAction({ key: 'c', ctrlOrMeta: true, alt: true, inField: true, selectionSize: 1 }), null);
    assert.equal(boardKeyAction({ key: 'PageUp', ctrlOrMeta: false, inField: true, selectionSize: 1 }), null);
    assert.equal(boardKeyAction({ key: 'PageUp', ctrlOrMeta: true, inField: false, selectionSize: 1 }), null);
    assert.equal(boardKeyAction({ key: 'PageDown', ctrlOrMeta: true, inField: false, selectionSize: 1 }), null);
  });
});

/** « La barre post-it affiche ses contrôles à la Miro » → epic-toolbar-contextuel-element : registre pur
 *  STICKY_BAR_ENTRIES + planner planStickyBar (routage par type, inertie des grisés, couleur INV-T2). */
describe('variante post-it — registre STICKY_BAR_ENTRIES et planner planStickyBar', () => {
  const stateOf = (plan: ReturnType<typeof planStickyBar>, id: string) => {
    const found = plan.controls.find((entry) => entry.id === id);
    assert.ok(found, `le contrôle « ${id} » est au registre`);
    return found!;
  };

  it('P-1 : ordre exact Miro sans « Convertir en » ni « Interligne », séparateurs exacts et Aa compact', () => {
    assert.deepEqual(
      STICKY_BAR_ENTRIES.map((entry) => [entry.id, entry.label]),
      [
        ['element-type', 'Autres formes'],
        ['font-family', 'Police'],
        ['font-size', 'Taille de police'],
        ['text-style', 'Type de texte'],
        ['align', 'Alignement'],
        ['bullets', "Ajout d'une liste"],
        ['link', 'Lien'],
        ['sticky-size', 'Taille du pense-bête'],
        ['color', 'Couleur de remplissage'],
        ['author', 'Auteur'],
        ['tag', 'Étiquette'],
        ['emoji', 'Émoji'],
        ['comment', 'Commenter'],
        ['lock', 'Verrouiller'],
      ],
    );
    assert.deepEqual(STICKY_BAR_SEPARATORS_AFTER, [
      'element-type', 'font-size', 'link', 'color', 'emoji', 'comment', 'lock',
    ]);
    for (const entry of STICKY_BAR_ENTRIES) {
      assert.ok(!entry.id.includes('convert') && !/convertir/i.test(entry.label), 'jamais de « Convertir en »');
      assert.notEqual(entry.id, 'line-height', 'pas d’Interligne sur Post-it');
    }
    const fontFamily = STICKY_BAR_ENTRIES.find((entry) => entry.id === 'font-family');
    assert.equal(fontFamily?.glyph, 'Aa');
    assert.equal(fontFamily?.text, undefined);
  });

  it('REQ-06 : le planner rend UN état par contrôle du registre, dans son ordre exact', () => {
    const plan = planStickyBar({ id: 'a', lockLevel: 'none', payload: { color: '#ffe066' } }, 'moi');
    assert.deepEqual(
      plan.controls.map((entry) => entry.id),
      STICKY_BAR_ENTRIES.map((entry) => entry.id),
      'les états suivent le registre — la pilule ne trie jamais',
    );
  });

  it('Renégociation 2026-12-13 « tout implémenté » / P-1 : TOUS les contrôles post-it sont câblés et ACTIFS — plus aucun grisée', () => {
    const plan = planStickyBar({ id: 'a', lockLevel: 'none' }, 'moi');
    assert.deepEqual(
      plan.controls.filter((entry) => !entry.wired).map((entry) => entry.id),
      [], // directive demandeur : « je ne veux plus d’icône grisée, plus de Bientôt » — zéro entrée non câblée.
    );
    assert.ok(plan.controls.length > 0);
    for (const entry of plan.controls) {
      assert.equal(entry.wired, true, `${entry.id} : câblé`);
      assert.equal(entry.enabled, true, `${entry.id} : ACTIF déverrouillé`);
    }
  });

  it('P-3 : sticky-size câblé actif déverrouillé, reflète S/M/L et carré/large, coupé au verrou', () => {
    assert.deepEqual(STICKY_SIZE_PRESETS, ['S', 'M', 'L']);
    assert.deepEqual(STICKY_PRESET_SIZES.S, { square: { w: 150, h: 150 }, rect: { w: 225, h: 135 } });
    assert.deepEqual(STICKY_PRESET_SIZES.M, { square: { w: 200, h: 200 }, rect: { w: 300, h: 180 } });
    assert.deepEqual(STICKY_PRESET_SIZES.L, { square: { w: 260, h: 260 }, rect: { w: 390, h: 234 } });
    assert.equal(isWideSticky(200, 200), false);
    assert.equal(isWideSticky(300, 180), true);
    assert.equal(stickySizePreset(150, 150), 'S');
    assert.equal(stickySizePreset(200, 200), 'M');
    assert.equal(stickySizePreset(260, 260), 'L');
    assert.equal(stickySizePreset(225, 135), 'S');
    assert.equal(stickySizePreset(300, 180), 'M');
    assert.equal(stickySizePreset(390, 234), 'L');

    const sq = planStickyBar({ id: 'a', lockLevel: 'none', w: 200, h: 200 }, 'moi');
    assert.equal(sq.isWide, false);
    assert.equal(sq.currentSizePreset, 'M');
    assert.deepEqual(stateOf(sq, 'sticky-size'), { id: 'sticky-size', enabled: true, wired: true });

    const wideL = planStickyBar({ id: 'b', lockLevel: 'none', w: 390, h: 234 }, 'moi');
    assert.equal(wideL.isWide, true);
    assert.equal(wideL.currentSizePreset, 'L');

    for (const lockLevel of ['simple', 'protected'] as const) {
      assert.equal(stateOf(planStickyBar({ id: 'a', lockLevel, lockedBy: 'alice' }, 'moi'), 'sticky-size').enabled, false);
    }
  });

  it("Retours 2026-12-13 (REQ-05') : element-type CÂBLÉ actif déverrouillé — coupé à tout verrou comme les autres modifications (INV-T2)", () => {
    assert.deepEqual(stateOf(planStickyBar({ id: 'a', lockLevel: 'none' }, 'moi'), 'element-type'), { id: 'element-type', enabled: true, wired: true });
    for (const lockLevel of ['simple', 'protected'] as const) {
      for (const lockedBy of ['moi', 'alice', null]) {
        assert.equal(stateOf(planStickyBar({ id: 'a', lockLevel, lockedBy }, 'moi'), 'element-type').enabled, false, `verrou ${lockLevel} (${lockedBy}) : conversion coupée`);
      }
    }
  });

  it('Story lettrage (REQ-12/REQ-11) : police ET taille câblées actives déverrouillées ; miroirs du rendu réel ; coupées à tout verrou', () => {
    const free = planStickyBar({ id: 'a', lockLevel: 'none' }, 'moi');
    assert.deepEqual(stateOf(free, 'font-family'), { id: 'font-family', enabled: true, wired: true });
    assert.deepEqual(stateOf(free, 'font-size'), { id: 'font-size', enabled: true, wired: true });

    // Miroirs EXACTS du rendu : famille stockée ou défaut du catalogue ; taille stockée ou 16.
    const bare = planStickyBar({ id: 'a' }, null);
    assert.equal(bare.currentFontFamily, DEFAULT_FONT_FAMILY_ID, 'sticky sans payload.fontFamily → défaut réellement rendu, jamais une valeur inventée');
    assert.equal(bare.currentFontSize, TEXT_DEFAULT_FONT_SIZE);
    const stored = planStickyBar({ id: 'a', payload: { fontFamily: 'roboto', fontSize: 32 } }, null);
    assert.equal(stored.currentFontFamily, 'roboto'); // « roboto » ∈ catalogue (HAPPY_PATH de la matrice).
    assert.equal(stored.currentFontSize, 32);

    // Tout verrou posé coupe police ET taille — câblés mais désactivés (INV-T2 : aucun PATCH émis côté pilule).
    for (const lockLevel of ['simple', 'protected'] as const) {
      for (const lockedBy of ['moi', 'alice', null]) {
        const locked = planStickyBar({ id: 'a', lockLevel, lockedBy }, 'moi');
        assert.equal(stateOf(locked, 'font-family').enabled, false, `verrou ${lockLevel} (${lockedBy}) : police coupée`);
        assert.equal(stateOf(locked, 'font-size').enabled, false, `verrou ${lockLevel} (${lockedBy}) : taille coupée`);
      }
    }
  });

  it('INV-T2 / REQ-04 : couleur câblée ACTIVE sur le fill courant déverrouillée ; coupée à tout verrou', () => {
    const free = planStickyBar({ id: 'a', lockLevel: 'none', payload: { color: '#ffe066' } }, 'moi');
    assert.deepEqual(stateOf(free, 'color'), { id: 'color', enabled: true, wired: true });
    assert.equal(free.currentFill, '#ffe066', "le dot reflète le fill réellement affiché (actif de palette)");

    // Verrou simple OU protégé (de qui que ce soit) : TOUS les contrôles câblés coupés — pastille comprise.
    for (const lockLevel of ['simple', 'protected'] as const) {
      for (const lockedBy of ['moi', 'alice', null]) {
        const locked = planStickyBar({ id: 'a', lockLevel, lockedBy }, 'moi');
        assert.equal(stateOf(locked, 'color').enabled, false, `verrou ${lockLevel} (${lockedBy}) : couleur coupée`);
        assert.equal(stateOf(locked, 'lock').enabled, false, `verrou ${lockLevel} (${lockedBy}) : « Verrouiller » rangée déjà posé`);
      }
    }
  });

  it('INV-T2 : la ligne « Verrouiller » est câblée à l’engine E02 et n active que sur post-it déverrouillé', () => {
    const free = planStickyBar({ id: 'a', lockLevel: 'none' }, 'moi');
    assert.deepEqual(stateOf(free, 'lock'), { id: 'lock', enabled: true, wired: true });
  });

  it('EDGE défaut : sticky sans payload.color — le plan porte le fill de repli rendu, jamais une couleur inventée', () => {
    const absent = planStickyBar({ id: 'a' }, null);
    assert.equal(absent.currentFill, STICKY_DEFAULT_FILL);
    const vide = planStickyBar({ id: 'a', payload: { color: '' } }, null);
    assert.equal(vide.currentFill, STICKY_DEFAULT_FILL, 'chaîne vide = pas de couleur stockée → repli');
  });

  it('le résumé verrou est celui du planner ⋮ — refus nommés conservés côté E02 (INV-T2)', () => {
    assert.deepEqual(planStickyBar({ id: 'a', lockLevel: 'protected', lockedBy: 'alice' }, 'moi').lock, {
      level: 'protected',
      lockedBy: 'alice',
      foreignProtected: true,
    });
    // Source absente : mêmes défauts que planContextMenu (verrou « none », fill de repli) — la pilule ne
    // monte jamais ce planner sans mono sticky ; le cas prouve surtout l'absence d'invention de couleur.
    const nul = planStickyBar(null, null);
    assert.deepEqual(nul.lock, { level: 'none', lockedBy: null, foreignProtected: false });
    assert.equal(nul.currentFill, STICKY_DEFAULT_FILL);
  });
});

/** « La barre texte porte taille et encre câblées comme Miro » → epic-toolbar-contextuel-element S3 : registre pur
 *  TEXT_BAR_ENTRIES + planner planTextBar (renégociation 2026-12-13 « tout implémenté » : TOUTE la rangée câblée,
 *  coupure au verrou) + bornes [8,96] du step WIRÉ. Rendu navigateur : recette partagée de la rangée post-it (S2). */
describe('variante texte — registre TEXT_BAR_ENTRIES, planner planTextBar et step planFontSizeStep', () => {
  const stateOf = (plan: ReturnType<typeof planTextBar>, id: string) => {
    const found = plan.controls.find((entry) => entry.id === id);
    assert.ok(found, `le contrôle « ${id} » est au registre`);
    return found!;
  };

  it('P-7 : ordre + labels verbatim Miro — les DOUZE contrôles (entrée « Opacité et remplissage » retirée)', () => {
    assert.equal(TEXT_BAR_ENTRIES.length, 12, 'les DOUZE contrôles de la barre texte Miro — ni un de plus, ni un de moins');
    // icône type · famille + stepper taille ‖ gras · alignement · listes · interligne ‖ lien ‖
    // couleur du texte (pastille) · surligneur ‖ commentaire · verrou.
    assert.deepEqual(
      TEXT_BAR_ENTRIES.map((entry) => [entry.id, entry.label]),
      [
        ['element-type', 'Autres formes'],
        ['font-family', 'Police'],
        ['font-size', 'Taille de police'],
        ['bold', 'Gras'],
        ['align', 'Alignement'],
        ['bullets', 'Listes'],
        ['line-height', 'Interligne'],
        ['link', 'Lien'],
        ['color', 'Couleur du texte'],
        ['highlight', 'Surligneur'],
        ['comment', 'Commenter'],
        ['lock', 'Verrouiller'],
      ],
    );
    // Depuis la story lettrage le texte FIGÉ « Noto Sans » de la capture a LAISSÉ place à la famille
    // RÉELLEMENT rendue — consommée du plan (currentFontFamily), plus au registre ; pas de glyphe.
    const fontFamily = TEXT_BAR_ENTRIES.find((entry) => entry.id === 'font-family');
    assert.equal(fontFamily?.text, undefined, 'plus de libellé figé au registre — la pilule affiche la famille réellement rendue');
    assert.equal(fontFamily?.glyph, undefined);
  });

  it('P-7 : les filets sont rendus APRÈS font-size · line-height · lien — registre lu par la pilule', () => {
    // Positions testées verbatim (leçon F1 S2 : les positions de séparateurs comptent) ; le composant consomme
    // CE tableau — jamais une liste recopiée dans le JSX. Le filet d'antan « après fill » est mort avec l'entrée.
    assert.deepEqual(TEXT_BAR_SEPARATORS_AFTER, ['font-size', 'line-height', 'link']);
    for (const id of TEXT_BAR_SEPARATORS_AFTER) {
      assert.ok(TEXT_BAR_ENTRIES.some((entry) => entry.id === id), `l'entrée séparatrice « ${id} » existe au registre`);
    }
  });

  it('REQ-08 : le planner rend UN état par contrôle du registre, dans son ordre exact', () => {
    const plan = planTextBar({ id: 'a', lockLevel: 'none' }, 'moi');
    assert.deepEqual(
      plan.controls.map((entry) => entry.id),
      TEXT_BAR_ENTRIES.map((entry) => entry.id),
      'les états suivent le registre — la pilule ne trie jamais',
    );
  });

  it('P-7 « tout implémenté » (retours demandeur 2026-12-13) : ZÉRO grise — la rangée texte est TOUTE câblée', () => {
    const plan = planTextBar({ id: 'a', lockLevel: 'none' }, 'moi');
    assert.deepEqual(
      plan.controls.filter((entry) => !entry.wired).map((entry) => entry.id),
      [], // plus AUCUNE entrée « bientôt » sur la variante texte.
    );
    for (const entry of plan.controls) {
      assert.equal(entry.enabled, true, `${entry.id} : actif dès que le verrou est levé`);
    }
    // L'entrée « Opacité et remplissage » n'existe PAS chez Miro pour une boîte texte — jamais de retour fantôme.
    assert.ok(!TEXT_BAR_ENTRIES.some((entry) => entry.id === 'fill'), "l'entrée fill a disparu du registre");
  });

  it("REQ-04 / OKR-2 : font-size ET couleur câblées ACTIVES déverrouillées ; « Verrouiller » actif uniquement libéré ; element-type CÂBLÉ (retours 2026-12-13)", () => {
    const free = planTextBar({ id: 'a', lockLevel: 'none' }, 'moi');
    assert.deepEqual(stateOf(free, 'font-size'), { id: 'font-size', enabled: true, wired: true });
    assert.deepEqual(stateOf(free, 'element-type'), { id: 'element-type', enabled: true, wired: true }, "l'icône type ouvre la grille « Autres formes » — jamais inerte déverrouillée.");
    assert.deepEqual(stateOf(free, 'color'), { id: 'color', enabled: true, wired: true });
    assert.deepEqual(stateOf(free, 'lock'), { id: 'lock', enabled: true, wired: true }, 'miroir du plan post-it : lock actif déverrouillé');
  });

  it('Story lettrage (REQ-12) : font-family câblée active déverrouillée — miroir du rendu réel', () => {
    const free = planTextBar({ id: 'a', lockLevel: 'none' }, 'moi');
    assert.deepEqual(stateOf(free, 'font-family'), { id: 'font-family', enabled: true, wired: true });
    // EDGE défaut : élément SANS fontFamily stocké → la famille RÉELLEMENT rendue (défaut du catalogue), jamais inventée.
    assert.equal(planTextBar({ id: 'a' }, null).currentFontFamily, DEFAULT_FONT_FAMILY_ID);
    assert.equal(planTextBar({ id: 'a', payload: { fontFamily: 'roboto' } }, null).currentFontFamily, 'roboto');
  });

  it('REQ-07 / INV-T2 : stepper, pastille et police coupés à TOUT verrou — même coupe que planStickyBar', () => {
    for (const lockLevel of ['simple', 'protected'] as const) {
      for (const lockedBy of ['moi', 'alice', null]) {
        const locked = planTextBar({ id: 'a', lockLevel, lockedBy }, 'moi');
        for (const id of ['font-size', 'color', 'lock', 'font-family']) {
          assert.equal(stateOf(locked, id).enabled, false, `verrou ${lockLevel} (${lockedBy}) : « ${id} » coupé`);
          assert.equal(stateOf(locked, id).wired, true, `« ${id} » reste câblé — c est le verrou qui parle, pas un grisage`);
        }
      }
    }
  });

  it('REQ-04 encre / EDGE défaut : currentFill mirror le rendu réel (payload.color ?? encre), jamais une couleur inventée', () => {
    assert.equal(planTextBar({ id: 'a', payload: { color: '#e03131' } }, 'moi').currentFill, '#e03131');
    assert.equal(planTextBar({ id: 'a' }, null).currentFill, '#1f2328', 'texte sans couleur stockée → encre du rendu réel (miroir CanvasBoard)');
    const nul = planTextBar(null, null);
    assert.deepEqual(nul.lock, { level: 'none', lockedBy: null, foreignProtected: false });
    assert.equal(nul.currentFill, '#1f2328', 'source absente : défauts du planner ⋮ — aucune invention');
  });

  it('EDGE défaut : currentFontSize part de LA taille réellement rendue (payload.fontSize ?? 16)', () => {
    assert.equal(planTextBar({ id: 'a' }, null).currentFontSize, TEXT_DEFAULT_FONT_SIZE);
    assert.equal(TEXT_DEFAULT_FONT_SIZE, 16, 'miroir EXACT du rendu texte `fontSize ?? 16` et du défaut serveur');
    assert.equal(planTextBar({ id: 'a', payload: { fontSize: 24 } }, null).currentFontSize, 24);
    // Valeur fractonnaire stockée par un PATCH manuel : le miroir du rendu la RELIE au lieu de l'inventer.
    assert.equal(planTextBar({ id: 'a', payload: { fontSize: 14.6 } }, null).currentFontSize, 14.6);
    const nul = planTextBar(null, null);
    assert.equal(nul.currentFontSize, TEXT_DEFAULT_FONT_SIZE, 'source absente → défaut rendu, jamais undefined');
  });

  it('MIRO_STICKY_PALETTE : source unique partagée de 16 hex Miro uniques (ToolRail + barre post-it)', () => {
    assert.equal(MIRO_STICKY_PALETTE.length, 16);
    assert.equal(new Set(MIRO_STICKY_PALETTE).size, 16, 'aucun doublon dans la palette post-it');
    for (const color of MIRO_STICKY_PALETTE) {
      assert.match(color, /^#[0-9a-f]{6}$/, `${color} est un hex minuscule 6 chiffres`);
    }
    assert.equal(MIRO_STICKY_PALETTE[MIRO_STICKY_PALETTE.length - 1], '#1a1a1a', 'noir en dernière case');
  });

  it('REQ-04 stepper : planFontSizeStep borné [4,96] — miroirs EXACTS du clamp serveur elements-routes.ts', () => {
    // Les constantes exportées SONT les miroirs documentés (le serveur reste la vérité).
    assert.equal(MIN_TEXT_FONT_SIZE, 4);
    assert.equal(MAX_TEXT_FONT_SIZE, 96);
    // Geste normal : ±1 autour de la taille rendue.
    assert.equal(planFontSizeStep(16, +1), 17);
    assert.equal(planFontSizeStep(16, -1), 15);
    assert.equal(planFontSizeStep(5, -1), 4);
    // Bornes miroir serveur : le geste ne descend jamais sous 4 ni ne dépasse 96 — aucune PATCH dans le vide.
    assert.equal(planFontSizeStep(MIN_TEXT_FONT_SIZE, -1), MIN_TEXT_FONT_SIZE);
    assert.equal(planFontSizeStep(MAX_TEXT_FONT_SIZE, +1), MAX_TEXT_FONT_SIZE);
    // Valeurs stockées hors bornes (PATCH manuel) : le geste est RENDU dans l'intervalle, jamais émis hors clamp.
    assert.equal(planFontSizeStep(-30, 1), MIN_TEXT_FONT_SIZE, 'valeur absurde relevée au plancher avant clamp');
    assert.equal(planFontSizeStep(4096, -1), MAX_TEXT_FONT_SIZE, 'plafond miroir serveur symétrique');
    // Valeur fractonnaire : le geste rend un entier propre (arrondi du plus proche).
    assert.equal(planFontSizeStep(14.6, +1), 16);
    assert.equal(planFontSizeStep(5.2, -1), 4);
    // Source absente : part du défaut rendu au lieu d inventer.
    assert.equal(planFontSizeStep(Number.NaN, +0), TEXT_DEFAULT_FONT_SIZE);
  });

  it('le résumé verrou est celui des autres planners — refus nommés conservés côté E02 (INV-T2)', () => {
    assert.deepEqual(planTextBar({ id: 'a', lockLevel: 'protected', lockedBy: 'alice' }, 'moi').lock, {
      level: 'protected',
      lockedBy: 'alice',
      foreignProtected: true,
    });
  });
});

// La matrice client de conversion (« Convertir en ») a été RETIRÉE avec sa surface UI (retours demandeur
// 2026-12-13, décision définitive — « ce bouton n'y sera jamais »). Son miroir serveur PATCH {type} vit dans
// server/tests/elements.test.ts ; la grille « Autres formes » est couverte par SHAPE_OPTIONS + le picker e2e.

describe('story copier/coller — presse-papiers clavier dans boardKeyAction (REQ-01..REQ-04/REQ-08/REQ-09)', () => {
  const base = { inField: false, ctrlOrMeta: true, selectionSize: 2 };

  it('Ctrl/Cmd+C·V·X·D hors champ → les quatre actions presse-papiers (Majuscule couverte par toLowerCase)', () => {
    assert.equal(boardKeyAction({ ...base, key: 'c' }), 'copy');
    assert.equal(boardKeyAction({ ...base, key: 'v' }), 'paste');
    assert.equal(boardKeyAction({ ...base, key: 'x' }), 'cut');
    assert.equal(boardKeyAction({ ...base, key: 'd' }), 'duplicate'); // renégociation demandeur 2026-12-12.
    assert.equal(boardKeyAction({ ...base, key: 'C' }), 'copy');
    assert.equal(boardKeyAction({ ...base, key: 'V' }), 'paste');
    assert.equal(boardKeyAction({ ...base, key: 'X' }), 'cut');
    assert.equal(boardKeyAction({ ...base, key: 'D' }), 'duplicate');
  });

  it('DANS une zone de saisie : les quatre combos restent NATIFS du navigateur → null', () => {
    for (const key of ['c', 'v', 'x', 'd']) {
      assert.equal(boardKeyAction({ ...base, inField: true, selectionSize: 3, key }), null, `« ${key} » avec Ctrl/Meta dans un champ : natif préservé`);
    }
  });

  it('SANS modificateur : aucune action presse-papiers — V/D gardent leur armement S4, C/X restent muets', () => {
    assert.equal(boardKeyAction({ ...base, ctrlOrMeta: false, key: 'c' }), null);
    assert.equal(boardKeyAction({ ...base, ctrlOrMeta: false, key: 'x' }), null);
    // L'armement S4 existant est INTACT : V → Sélection, D → losange (hors champ, sans Ctrl/Meta/Alt).
    const armBase = { inField: false, ctrlOrMeta: false, selectionSize: 0 };
    assert.deepEqual(boardKeyAction({ ...armBase, key: 'v' }), { arm: 'select' });
    assert.deepEqual(boardKeyAction({ ...armBase, key: 'd' }), { arm: 'diamond' });
  });

  it('la sélection vide ne bloque PAS le mapping pur — le no-op silencieux (REQ-10) est décidé par la vue', () => {
    for (const [key, action] of [['c', 'copy'], ['v', 'paste'], ['x', 'cut'], ['d', 'duplicate']] as const) {
      assert.equal(boardKeyAction({ inField: false, ctrlOrMeta: true, selectionSize: 0, key }), action);
    }
  });

  it('les raccourcis existants ne régressent pas : Ctrl+A, Ctrl+Z/Y, Suppr, Escape inchangés', () => {
    assert.equal(boardKeyAction({ inField: false, ctrlOrMeta: true, selectionSize: 0, key: 'a' }), 'select-all');
    assert.equal(boardKeyAction({ inField: false, ctrlOrMeta: true, selectionSize: 0, key: 'z' }), 'undo');
    assert.equal(boardKeyAction({ inField: false, ctrlOrMeta: true, selectionSize: 0, shift: true, key: 'y' }), 'redo'); // Ctrl+Maj+Y n'est pas redéfini par la story.
    assert.equal(boardKeyAction({ inField: false, ctrlOrMeta: false, selectionSize: 1, key: 'Delete' }), 'delete-selection');
    assert.equal(boardKeyAction({ ...base, key: 'Escape', ctrlOrMeta: false }), 'clear-selection');
  });
});

/** « La barre forme choisit sa forme et ses couleurs comme Miro » → epic-toolbar-contextuel-element S4 : registre pur
 *  SHAPE_BAR_ENTRIES (+ séparateurs SHAPE_BAR_SEPARATORS_AFTER) + grille « Autres formes » (SHAPE_OPTIONS, libellés FR
 *  verbatim du tool-rail) + planner planShapeBar ({element-type, color — les DEUX pastilles, lock, lettrage} câblés ;
 *  tout le reste « bientôt », coupé au verrou comme planTextBar). Rendu navigateur : recette partagée des rangées post-it/texte (S2/S3). */
describe('variante forme — registre SHAPE_BAR_ENTRIES, grille « Autres formes » et planner planShapeBar', () => {
  const stateOf = (plan: ReturnType<typeof planShapeBar>, id: string) => {
    const found = plan.controls.find((entry) => entry.id === id);
    assert.ok(found, `le contrôle « ${id} » est au registre`);
    return found!;
  };

  it('P-2 : ordre exact Miro Forme sans « Convertir en » — 14 contrôles et séparateurs Miro', () => {
    assert.deepEqual(
      SHAPE_BAR_ENTRIES.map((entry) => entry.id),
      [
        'element-type', 'font-family', 'font-size',
        'text-style', 'align', 'line-height', 'bullets', 'link',
        'color', 'highlight', 'stroke-style', 'fill',
        'comment', 'lock',
      ],
    );
    const fontFamily = SHAPE_BAR_ENTRIES.find((entry) => entry.id === 'font-family');
    assert.equal(fontFamily?.glyph, undefined, 'pas de glyphe Aa sur la barre Forme');
    assert.equal(fontFamily?.text, undefined);
  });

  it('« Convertir en » ABSENT du registre — retiré à la demande du demandeur 2026-12-13 (ni câblé NI grisé)', () => {
    for (const entry of SHAPE_BAR_ENTRIES) {
      assert.ok(!entry.id.includes('convert'), `aucun contrôle « convert » au registre — ${entry.id}`);
      assert.ok(!/convertir/i.test(entry.label), `aucun label « Convertir en » — ${entry.label}`);
    }
  });

  it('P-2 : filets Miro sur la barre Forme', () => {
    assert.deepEqual(SHAPE_BAR_SEPARATORS_AFTER, [
      'element-type', 'font-family', 'font-size', 'link', 'highlight', 'fill', 'comment', 'lock',
    ]);
    const ids = new Set(SHAPE_BAR_ENTRIES.map((entry) => entry.id));
    for (const after of SHAPE_BAR_SEPARATORS_AFTER) assert.ok(ids.has(after), `le filet « après ${after} » désigne une entrée`);
  });

  it("Retours 2026-12-13 (parité trois barres) : element-type de la barre forme CÂBLÉ actif déverrouillé, coupé au verrou", () => {
    assert.deepEqual(stateOf(planShapeBar({ id: 'a', lockLevel: 'none' }, 'moi'), 'element-type'), { id: 'element-type', enabled: true, wired: true });
    for (const lockLevel of ['simple', 'protected'] as const) {
      assert.equal(stateOf(planShapeBar({ id: 'a', lockLevel, lockedBy: 'alice' }, 'moi'), 'element-type').enabled, false, `verrou ${lockLevel} : conversion coupée`);
    }
  });

  it('P-4 : SHAPE_OPTIONS restreint aux 23 vraies formes géométriques (ToolRail) et SWITCH_TYPE_OPTIONS porte les 27 cases Miro', () => {
    assert.equal(SHAPE_OPTIONS.length, 23);
    assert.deepEqual(
      SHAPE_OPTIONS.map((option) => option.kind),
      [
        'rectangle', 'rounded-square', 'ellipse', 'triangle', 'diamond',
        'callout', 'parallelogram', 'star',
        'arrow-right', 'arrow-left', 'double-arrow',
        'pentagon', 'hexagon', 'octagon',
        'table', 'trapezoid', 'burst',
        'cross', 'cylinder', 'brace-left', 'brace-right',
        'step', 'pentagon-arrow',
      ],
    );
    assert.equal(SWITCH_TYPE_OPTIONS.length, 27);
    assert.equal(SWITCH_TYPE_COLLAPSED_COUNT, 12);
    assert.deepEqual(
      SWITCH_TYPE_OPTIONS.slice(0, SWITCH_TYPE_COLLAPSED_COUNT).map((option) => option.id),
      [
        'card', 'text', 'sticky-square', 'sticky-rect',
        'rectangle', 'rounded-square', 'ellipse', 'triangle',
        'diamond', 'callout', 'parallelogram', 'star',
      ],
    );
    assert.equal(SWITCH_TYPE_OPTIONS[0].disabled, true, 'Carte est grisée « bientôt »');
    assert.deepEqual(SWITCH_TYPE_OPTIONS[1].target, { kind: 'text' });
    assert.deepEqual(SWITCH_TYPE_OPTIONS[2].target, { kind: 'sticky', variant: 'square' });
    assert.deepEqual(SWITCH_TYPE_OPTIONS[3].target, { kind: 'sticky', variant: 'rect' });
    for (const option of SWITCH_TYPE_OPTIONS.slice(4)) {
      assert.equal(option.target.kind, 'shape');
      assert.ok(!option.disabled);
    }

    // activeSwitchTypeId marque le vrai type actif sur les 3 types convertibles
    assert.equal(activeSwitchTypeId({ type: 'text' }), 'text');
    assert.equal(activeSwitchTypeId({ type: 'sticky', w: 200, h: 200 }), 'sticky-square');
    assert.equal(activeSwitchTypeId({ type: 'sticky', w: 300, h: 180 }), 'sticky-rect');
    assert.equal(activeSwitchTypeId({ type: 'shape', payload: { shape: 'diamond' } }), 'diamond');
    assert.equal(activeSwitchTypeId({ type: 'shape', payload: {} }), 'rectangle');
    assert.equal(activeSwitchTypeId({ type: 'frame' }), null);
  });

  it('P-2 : palettes Miro (24 Fill dont transparent, 23 Text sans transparent), presets taille et renderedShapeTextColor', () => {
    assert.equal(MIRO_FILL_COLORS.length, 24);
    assert.equal(MIRO_FILL_COLORS[0], 'transparent');
    assert.equal(MIRO_TEXT_COLORS.length, 23);
    assert.ok(!MIRO_TEXT_COLORS.includes('transparent'));
    assert.deepEqual(FONT_SIZE_PRESETS, [4, 8, 10, 12, 14, 18, 24, 32, 48, 64]);
    assert.equal(shapeInk('transparent'), '#1f2328');
    assert.equal(renderedShapeTextColor({ color: '#ffffff' }), '#1f2328');
    assert.equal(renderedShapeTextColor({ color: 'transparent' }), '#1f2328');
    assert.equal(renderedShapeTextColor({ color: '#1a1a1a' }), shapeInk('#1a1a1a'));
    assert.equal(renderedShapeTextColor({ color: '#ffffff', textColor: '#bd0a0a' }), '#bd0a0a');
    assert.equal(planShapeBar({ id: 's', payload: { color: 'transparent', textColor: '#305bab' } }, null).currentTextColor, '#305bab');
    assert.equal(planShapeBar({ id: 's', payload: { color: 'transparent' } }, null).currentTextColor, '#1f2328');
  });

  it('REQ-08 : le planner rend UN état par contrôle du registre, dans son ordre exact', () => {
    const plan = planShapeBar({ id: 'a', lockLevel: 'none' }, 'moi');
    assert.deepEqual(
      plan.controls.map((entry) => entry.id),
      SHAPE_BAR_ENTRIES.map((entry) => entry.id),
    );
  });

  it('Renégociation 2026-12-13 « tout implémenté » / P-2 : TOUS les contrôles forme sont câblés et ACTIFS — plus aucun grisée', () => {
    const plan = planShapeBar({ id: 'a', lockLevel: 'none' }, 'moi');
    assert.deepEqual(
      plan.controls.filter((entry) => !entry.wired).map((entry) => entry.id),
      [], // directive demandeur : plus de « bientôt » — surligneur, bordure ◌ et commentaires désormais câblés.
    );
    for (const entry of plan.controls) {
      assert.equal(entry.wired, true, `${entry.id} : câblé`);
      assert.equal(entry.enabled, true, `${entry.id} : ACTIF déverrouillé`);
    }
  });

  it('REQ-04/OKR-2 + REQ-09 : icône « Autres formes » (element-type), les DEUX pastilles couleur et le verrou câblés ACTIFS déverrouillés', () => {
    const free = planShapeBar({ id: 'a', lockLevel: 'none' }, 'moi');
    assert.deepEqual(stateOf(free, 'element-type'), { id: 'element-type', enabled: true, wired: true });
    assert.deepEqual(stateOf(free, 'color'), { id: 'color', enabled: true, wired: true });
    assert.deepEqual(stateOf(free, 'fill'), { id: 'fill', enabled: true, wired: true }, 'la SECONDE pastille écrit le même champ unique payload.color');
    assert.deepEqual(stateOf(free, 'lock'), { id: 'lock', enabled: true, wired: true }, 'miroir des plans post-it/texte : lock actif déverrouillé');
  });

  it('Story lettrage (REQ-12/REQ-11) : police ET taille câblées actives déverrouillées ; miroirs du rendu réel', () => {
    const free = planShapeBar({ id: 'a', lockLevel: 'none' }, 'moi');
    assert.deepEqual(stateOf(free, 'font-family'), { id: 'font-family', enabled: true, wired: true });
    assert.deepEqual(stateOf(free, 'font-size'), { id: 'font-size', enabled: true, wired: true });
    const bare = planShapeBar({ id: 'a' }, null);
    assert.equal(bare.currentFontFamily, DEFAULT_FONT_FAMILY_ID, 'forme sans payload.fontFamily → défaut réellement rendu');
    assert.equal(bare.currentFontSize, TEXT_DEFAULT_FONT_SIZE);
    const stored = planShapeBar({ id: 'a', payload: { fontFamily: 'playfair-display', fontSize: 48 } }, null);
    assert.equal(stored.currentFontFamily, 'playfair-display'); // « Playfair Display » ∈ catalogue embarqué.
    assert.equal(stored.currentFontSize, 48);
  });

  it('REQ-07 / INV-T2 : tout verrou posé coupe element-type/color/fill/lock et le lettrage — câblés mais désactivés, quel que soit le poseur', () => {
    for (const lockLevel of ['simple', 'protected'] as const) {
      for (const lockedBy of ['moi', 'alice', null]) {
        const locked = planShapeBar({ id: 'a', lockLevel, lockedBy }, 'moi');
        for (const id of ['element-type', 'color', 'fill', 'lock', 'font-family', 'font-size']) {
          assert.equal(stateOf(locked, id).enabled, false, `verrou ${lockLevel} (${lockedBy}) : « ${id} » coupé`);
          assert.equal(stateOf(locked, id).wired, true, `« ${id} » reste câblé — c est le verrou qui parle, pas un grisage`);
        }
      }
    }
  });

  it('REQ-09/EDGE défaut : currentShape ET currentFill miroirs EXACTS du rendu (rectangle / #ffffff JAMAIS l encre texte)', () => {
    assert.equal(SHAPE_DEFAULT_FILL, '#ffffff', 'miroir EXACT de SHAPE_PLACE_COLOR côté CanvasBoard');
    const bare = planShapeBar({ id: 'a' }, null);
    assert.equal(bare.currentShape, 'rectangle', 'forme sans payload.shape → rectangle réellement rendu (miroir String(payload.shape ?? \'rectangle\'))');
    assert.equal(bare.currentFill, '#ffffff', 'forme sans payload.color → blanc réellement rendu — JAMAIS l encre texte #1f2328');
    assert.notEqual(bare.currentFill, '#1f2328', 'le fill d une forme diffère de l encre du texte (S3)');
    // Valeurs stockées : les miroirs RELISENT le rendu au lieu de l inventer.
    const stored = planShapeBar({ id: 'a', payload: { shape: 'ellipse', color: '#e03131' } }, null);
    assert.equal(stored.currentShape, 'ellipse');
    assert.equal(stored.currentFill, '#e03131');
  });

  it('source absente et résumé verrou : défauts du planner ⋮ (lettrage inclus), isForeignProtected identique aux autres plans', () => {
    const nul = planShapeBar(null, null);
    assert.equal(nul.currentShape, 'rectangle');
    assert.equal(nul.currentFill, '#ffffff');
    assert.equal(nul.currentFontFamily, DEFAULT_FONT_FAMILY_ID, 'source absente → famille réellement rendue par défaut — jamais une valeur inventée');
    assert.equal(nul.currentFontSize, TEXT_DEFAULT_FONT_SIZE);
    assert.deepEqual(nul.lock, { level: 'none', lockedBy: null, foreignProtected: false });
    assert.deepEqual(planShapeBar({ id: 'a', lockLevel: 'protected', lockedBy: 'alice' }, 'moi').lock, {
      level: 'protected',
      lockedBy: 'alice',
      foreignProtected: true,
    });
  });
});

/** Story « Le lettrage » (REQ-12/REQ-13) — le catalogue libre embarqué consommé par les trois sous-menus :
 *  comptage CONTRACTUEL ≥ 41, ids uniques stables anglais et helpers miroirs du rendu réel. L'index lu est
 *  app/fonts/index.json — LE MÊME fichier que l'allowlist serveur (server/font-catalog.ts) : un seul référentiel. */
describe('Story lettrage — catalogue FONT_FAMILIES embarqué et helpers miroirs', () => {
  it('REQ-13 : comptage CONTRACTUEL ≥ 41 familles nommées ; ids uniques ; entrées complètes (fichier woff2)', () => {
    assert.ok(FONT_FAMILIES.length >= 41, `catalogue de ${FONT_FAMILIES.length} familles — le contrat exige ≥ 41`);
    const ids = new Set<string>();
    for (const entry of FONT_FAMILIES) {
      assert.match(entry.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `id stable anglais kebab-case — ${entry.id}`);
      assert.ok(!ids.has(entry.id), `id dupliqué au catalogue — ${entry.id}`);
      ids.add(entry.id);
      assert.ok(entry.name.length > 0, `nom d'affichage présent pour ${entry.id}`);
      assert.equal(entry.file, `${entry.id}.woff2`, 'le fichier servi sous /fonts porte l id stable');
    }
  });

  it('Le défaut du rendu (noto-sans) est au jeu — libellé verbatim des captures Miro', () => {
    const noto = FONT_FAMILIES.find((entry) => entry.id === DEFAULT_FONT_FAMILY_ID);
    assert.ok(noto, `DEFAULT_FONT_FAMILY_ID (${DEFAULT_FONT_FAMILY_ID}) ∈ catalogue embarqué`);
    assert.equal(noto?.name, 'Noto Sans');
  });

  it('fontFamilyName : id → nom d affichage ; id inconnu se REPLIE sur lui-même — jamais un autre nom inventé', () => {
    assert.equal(fontFamilyName('roboto'), 'Roboto');
    assert.equal(fontFamilyName('source-sans-3'), 'Source Sans 3'); // libellés à espaces conservés verbatim.
    assert.equal(fontFamilyName('comic-sans-x'), 'comic-sans-x', 'hors jeu : repli sur l id — aucune invention de nom');
  });

  it('renderedFontFamilyId (miroir du rendu CONTENU) : famille stockée sinon défaut du catalogue — jamais une valeur inventée', () => {
    assert.equal(renderedFontFamilyId('roboto'), 'roboto');
    assert.equal(renderedFontFamilyId(undefined), DEFAULT_FONT_FAMILY_ID);
    assert.equal(renderedFontFamilyId(null), DEFAULT_FONT_FAMILY_ID);
    assert.equal(renderedFontFamilyId(''), DEFAULT_FONT_FAMILY_ID, 'chaîne vide = pas de famille stockée → défaut rendu (EDGE défaut)');
  });
});

// ---------- epic-import-tableau-miro S1 (REQ-01..REQ-03, INV-B1) : armements et planners du tableau ----------

describe('Epic import tableau Miro S1 — le type d élément « table » côté pur', () => {
  it('REQ-01 : l armement « element-table » se projette en {kind: table} ; le ShapeKind contour « table » garde sa silhouette (revue S1 — ids distincts)', () => {
    // Le rail Tableau arme via l'id DISTINCT 'element-table' → LE TYPE D'ÉLÉMENT.
    assert.deepEqual(pendingToolFromArm('element-table'), { kind: 'table' });
    // NON-RÉGRESSION : la forme de contour « table » du popover Formes se projette toujours en shape.
    assert.deepEqual(pendingToolFromArm('table'), { kind: 'shape', shape: 'table' });
    // Usage unique (REQ-01) : le posage consomme l'outil comme sticky/formes/cadre → retour Sélection.
    assert.equal(pendingToolAfterPlacement({ kind: 'table' }), null);
  });

  it('Never du plan : AUCUN raccourci clavier inventé pour le tableau — boardKeyAction ne produit jamais {arm: table}', () => {
    const base = { ctrlOrMeta: false, inField: false, selectionSize: 0 };
    for (const key of ['t', 'b', 'T', 'B', 'a', 'z']) {
      assert.notDeepEqual(
        boardKeyAction({ ...base, key }),
        { arm: 'element-table' },
        `la touche ${key} n arme pas l élément-table`,
      );
    }
  });

  it('INV-B1 : planGroupResize admet la table au RATIO LIBRE (pas de lockedAspect sticky) ; le verrou reste nommé', () => {
    const elements = [
      { id: 't1', type: 'table', x: 0, y: 0, w: 600, h: 250 },
      { id: 's1', type: 'sticky', x: 700, y: 0, w: 200, h: 200 },
    ];
    const plan = planGroupResize(elements, new Set(['t1', 's1']));
    assert.deepEqual(plan.entries.map((entry) => entry.id), ['t1', 's1'], 'table ET sticky redimensionnables');
    assert.equal(plan.lockNote, null);
    assert.notEqual(plan.entries.find((entry) => entry.id === 't1')?.lockedAspect, true, 'la table garde le ratio libre des formes — pas de carré verrouillé');

    // Verrous : refus nommé comme sur tous les types (même calque planGroupDrag) — la table verrouillée
    // reste en place tandis que la cosélection déverrouillée redimensionne, le nom du poseur étant cité.
    const locked = planGroupResize(
      [
        { id: 't2', type: 'table', x: 0, y: 0, w: 600, h: 250, lockLevel: 'protected', lockedBy: 'alice' },
        { id: 'sh1', type: 'shape', x: 700, y: 0, w: 180, h: 120 },
      ],
      new Set(['t2', 'sh1']),
    );
    assert.deepEqual(locked.entries.map((entry) => entry.id), ['sh1'], 'la table verrouillée ne redimensionne pas');
    assert.match(locked.lockNote ?? '', /alice/, 'le toast nommé cite le poseur du verrou');
  });

  it('le texte reste EXCLU du redimensionnement — extension du tableau sans régression (REQ-06 historique)', () => {
    const plan = planGroupResize([{ id: 'x1', type: 'text', x: 0, y: 0, w: 120, h: 30 }], new Set(['x1']));
    assert.deepEqual(plan.entries, []);
  });
});

// ---------- Menu clic droit parité Miro (story-menu-clic-droit-parite-miro) — planners purs T4/T5/T6 ----------

describe('planUnlockAll (« Déverrouiller tout » board-wide, INV-2)', () => {
  it('ne cible QUE les verrous posés par l’utilisateur courant (simple et protégé-soi)', () => {
    const plan = planUnlockAll(
      [
        { id: 'mine-simple', lockLevel: 'simple', lockedBy: 'gilles' },
        { id: 'mine-protected', lockLevel: 'protected', lockedBy: 'gilles' },
        { id: 'theirs-simple', lockLevel: 'simple', lockedBy: 'alice' },
        { id: 'theirs-protected', lockLevel: 'protected', lockedBy: 'alice' },
      ],
      'gilles',
    );
    assert.deepEqual(plan.targets, ['mine-simple', 'mine-protected']);
  });

  it('les verrous d’autrui sont JAMAIS ciblés — note nommée quand un déverrouillage a lieu', () => {
    const plan = planUnlockAll(
      [
        { id: 'a1', lockLevel: 'simple', lockedBy: 'gilles' },
        { id: 'b1', lockLevel: 'protected', lockedBy: 'alice' },
        { id: 'b2', lockLevel: 'simple', lockedBy: undefined }, // poseur inconnu → repli « — » (matrice INV-2).
      ],
      'gilles',
    );
    assert.deepEqual(plan.targets, ['a1']);
    assert.match(plan.foreignNote ?? '', /alice/, 'la note cite les poseurs d’autrui');
    assert.doesNotMatch(plan.foreignNote ?? '', /gilles/);
  });

  it('rien à déverrouiller → aucune cible, AUCUNE note (no-op silencieux justifié)', () => {
    const plan = planUnlockAll(
      [
        { id: 'free', lockLevel: 'none' },
        { id: 'theirs', lockLevel: 'simple', lockedBy: 'alice' },
      ],
      'gilles',
    );
    assert.deepEqual(plan.targets, []);
    assert.equal(plan.foreignNote, null);
  });

  it('pseudo absent → aucun verrou n’est « le mien » : board entier laissé intact (INV-2 par construction)', () => {
    const plan = planUnlockAll([{ id: 'x', lockLevel: 'simple', lockedBy: 'gilles' }], null);
    assert.deepEqual(plan.targets, []);
  });

  it('éléments déverrouillés ignorés silencieusement (hors note)', () => {
    const plan = planUnlockAll([{ id: 'free' }, { id: 'mine', lockLevel: 'simple', lockedBy: 'gilles' }], 'gilles');
    assert.deepEqual(plan.targets, ['mine']);
    assert.equal(plan.foreignNote, null);
  });
});

describe('boardKeyAction — raccourcis du menu clic droit (REQ-22)', () => {
  const base = { ctrlOrMeta: false, inField: false, selectionSize: 0 };

  it('G bascule « Afficher le quadrillage » hors champ éditable', () => {
    assert.equal(boardKeyAction({ ...base, key: 'g' }), 'toggle-grid');
  });
  it('Maj+C bascule « Afficher les commentaires du tableau » — jamais dans un champ (natif navigateur préservé)', () => {
    assert.equal(boardKeyAction({ ...base, key: 'C', shift: true }), 'toggle-comments');
    assert.equal(boardKeyAction({ ...base, key: 'c' }), null, 'le c sans shift reste libre (pas d’armement C)');
    assert.equal(boardKeyAction({ ...base, inField: true, key: 'C', shift: true }), null);
  });
  it('Alt+1 = « Tout afficher » ; G/Maj+C restent inactifs dans un champ éditable', () => {
    assert.equal(boardKeyAction({ ...base, alt: true, key: '1' }), 'fit-all');
    assert.equal(boardKeyAction({ ...base, inField: true, key: 'g' }), null);
    assert.equal(boardKeyAction({ ...base, ctrlOrMeta: true, alt: true, key: '1' }), null); // Ctrl+Alt préservé navigateur.
  });
  it('les raccourcis existants ne régressent pas (armements V et PageUp inchangés)', () => {
    assert.deepEqual(boardKeyAction({ ...base, key: 'v' }), { arm: 'select' });
    assert.equal(boardKeyAction({ ...base, key: 'PageUp' }), 'z-front');
  });
});

describe('snapGroupDelta (« Aligner sur le quadrillage », REQ-17)', () => {
  it('cale le bord UNION de départ du geste sur la maille monde', () => {
    const { dx, dy } = snapGroupDelta({ x: 10, y: 25 }, 33, -9);
    // 10+33=43 → 56 (multiple de 28) ⇒ dx = 46 ; 25-9=16 → 28 ⇒ dy = 3.
    assert.equal(dx, 46);
    assert.equal(dy, 3);
    assert.equal((10 + dx) % CANVAS_GRID_STEP, 0);
    assert.equal((25 + dy) % CANVAS_GRID_STEP, 0);
  });

  it('delta ramené à zéro quand le bord de départ est déjà aligné', () => {
    const aligned = snapGroupDelta({ x: 28, y: -56 }, 7, -3); // 28+7=35→28 ; -59→-56.
    assert.equal(aligned.dx, 0);
    assert.equal(aligned.dy, 0);
  });

  it('pas dégénéré (step ≤ 0) → delta brut tel quel', () => {
    assert.deepEqual(snapGroupDelta({ x: 10, y: 10 }, 33, 44, 0), { dx: 33, dy: 44 });
  });
});
