import { ChallengeTask, TriangleConstraint } from '../types/geometry';
import { analyzeConstraint } from '../utils/geometryMath';

export const MPM2D_CHALLENGES: ChallengeTask[] = [
  {
    id: 'sss-unique',
    code: 'Task 01 · SSS',
    title: 'Three Given Sides (SSS Congruence)',
    curriculumNote: 'MPM2D · Analytic Geometry & Congruence',
    summary: 'Use the metric ruler and compass to construct a unique scalene triangle from three side lengths.',
    constraint: {
      type: 'SSS',
      sideAB: 8.0,
      sideAC: 5.0,
      sideBC: 6.0,
    },
    steps: [
      {
        title: 'Draw base segment AB',
        instruction: 'Use the Ruler and Segment tool to draw horizontal base AB of length 8.0 cm.',
        instrumentHint: 'ruler',
      },
      {
        title: 'Sweep arc from vertex A',
        instruction: 'Snap the Compass needle to vertex A, set the radius to 5.0 cm, and sweep an arc above AB.',
        instrumentHint: 'compass',
      },
      {
        title: 'Sweep intersecting arc from vertex B',
        instruction: 'Move the Compass needle to vertex B, set the radius to 6.0 cm, and sweep an arc crossing the first arc.',
        instrumentHint: 'compass',
      },
      {
        title: 'Mark vertex C and close the triangle',
        instruction: 'Use the Segment tool to connect A and B to the exact arc intersection point C.',
        instrumentHint: 'segment',
      },
    ],
    reflectionPrompt: 'Why do these three side lengths produce only one unique triangle (ignoring flips and rotations)?',
  },
  {
    id: 'sas-included',
    code: 'Task 02 · SAS',
    title: 'Two Sides & Included Angle (SAS)',
    curriculumNote: 'MPM2D · Cosine Law Foundations',
    summary: 'Combine the protractor and compass to construct a triangle with a specified included angle.',
    constraint: {
      type: 'SAS',
      sideAB: 9.0,
      angleA: 50,
      sideAC: 6.5,
    },
    steps: [
      {
        title: 'Draw base segment AB',
        instruction: 'Draw segment AB measuring 9.0 cm along the grid or ruler edge.',
        instrumentHint: 'ruler',
      },
      {
        title: 'Measure 50° with the protractor',
        instruction: 'Place the Protractor centre on vertex A, align its 0° baseline along AB, dial 50°, and click "Draw Ray".',
        instrumentHint: 'protractor',
      },
      {
        title: 'Mark length AC = 6.5 cm',
        instruction: 'Snap the Compass needle to A, set radius to 6.5 cm, and sweep an arc across the 50° ray to locate C.',
        instrumentHint: 'compass',
      },
      {
        title: 'Complete sides AC and BC',
        instruction: 'Connect A to the intersection C, and B to C using the Segment tool.',
        instrumentHint: 'segment',
      },
    ],
    reflectionPrompt: 'Measure the third side BC after completing your drawing. How does it compare to the Cosine Law prediction?',
  },
  {
    id: 'asa-two-angles',
    code: 'Task 03 · ASA',
    title: 'Two Angles & Included Side (ASA)',
    curriculumNote: 'MPM2D · Sine Law Foundations',
    summary: 'Locate vertex C by intersecting two protractor rays drawn from the endpoints of base AB.',
    constraint: {
      type: 'ASA',
      sideAB: 8.5,
      angleA: 40,
      angleB: 65,
    },
    steps: [
      {
        title: 'Draw base segment AB',
        instruction: 'Draw horizontal base AB measuring 8.5 cm.',
        instrumentHint: 'ruler',
      },
      {
        title: 'Construct ray at ∠A = 40°',
        instruction: 'Centre the Protractor on A, align with AB, set the sight arm to 40° (counter-clockwise from right), and draw the ray.',
        instrumentHint: 'protractor',
      },
      {
        title: 'Construct ray at ∠B = 65°',
        instruction: 'Move the Protractor centre to B, keep the baseline horizontal, dial 115° on the outer scale (65° inner scale from left), and draw the ray.',
        instrumentHint: 'protractor',
      },
      {
        title: 'Connect vertices to the ray intersection',
        instruction: 'Snap segments AC and BC to the crosshair where the two construction rays cross.',
        instrumentHint: 'segment',
      },
    ],
    reflectionPrompt: 'Without measuring with the protractor, what must ∠C equal, and why?',
  },
  {
    id: 'right-pythagorean',
    code: 'Task 04 · Right △',
    title: 'Right Triangle (6–8–10 Scale)',
    curriculumNote: 'MPM2D · Primary Trigonometric Ratios',
    summary: 'Construct a right-angled triangle at vertex A and verify the Pythagorean relationship on the hypotenuse.',
    constraint: {
      type: 'SAS',
      sideAB: 8.0,
      angleA: 90,
      sideAC: 6.0,
    },
    steps: [
      {
        title: 'Draw leg AB = 8.0 cm',
        instruction: 'Construct horizontal leg AB of length 8.0 cm.',
        instrumentHint: 'ruler',
      },
      {
        title: 'Construct a 90° perpendicular ray at A',
        instruction: 'Place the Protractor at A aligned with AB, set the sight arm to 90°, and draw a vertical ray.',
        instrumentHint: 'protractor',
      },
      {
        title: 'Measure leg AC = 6.0 cm',
        instruction: 'Use the Compass at A with radius 6.0 cm to intersect the perpendicular ray at C.',
        instrumentHint: 'compass',
      },
      {
        title: 'Draw hypotenuse BC',
        instruction: 'Connect A to C and B to C. Verify that BC measures 10.0 cm.',
        instrumentHint: 'segment',
      },
    ],
    reflectionPrompt: 'Compute tan(∠B) = AC / AB and check whether your constructed ∠B matches arctan(6/8) ≈ 36.9°.',
  },
  {
    id: 'isosceles-symmetry',
    code: 'Task 05 · Isosceles',
    title: 'Isosceles Triangle Construction',
    curriculumNote: 'MPM2D · Geometric Properties of Triangles',
    summary: 'Use identical compass radii from both base endpoints to create congruent legs and equal base angles.',
    constraint: {
      type: 'SSS',
      sideAB: 7.0,
      sideAC: 6.5,
      sideBC: 6.5,
    },
    steps: [
      {
        title: 'Draw base AB = 7.0 cm',
        instruction: 'Construct base segment AB measuring 7.0 cm.',
        instrumentHint: 'ruler',
      },
      {
        title: 'Sweep arc of 6.5 cm from A',
        instruction: 'Set Compass radius to 6.5 cm at vertex A and sweep an arc above the midpoint of AB.',
        instrumentHint: 'compass',
      },
      {
        title: 'Keep radius 6.5 cm and sweep from B',
        instruction: 'Without changing the compass opening, move the needle to B and sweep a second arc to intersect the first.',
        instrumentHint: 'compass',
      },
      {
        title: 'Close the isosceles triangle',
        instruction: 'Connect A and B to vertex C and inspect ∠A and ∠B in the live readout.',
        instrumentHint: 'segment',
      },
    ],
    reflectionPrompt: 'Observe ∠A and ∠B in your completed triangle. What does the Isosceles Triangle Theorem state about angles opposite equal sides?',
  },
  {
    id: 'impossible-inequality',
    code: 'Task 06 · Inequality',
    title: 'Triangle Inequality Investigation',
    curriculumNote: 'MPM2D · Side-Length Constraints',
    summary: 'Attempt to construct a triangle with sides 9.0 cm, 4.0 cm, and 3.5 cm to observe why certain side constraints fail.',
    constraint: {
      type: 'SSS',
      sideAB: 9.0,
      sideAC: 4.0,
      sideBC: 3.5,
    },
    steps: [
      {
        title: 'Draw longest side AB = 9.0 cm',
        instruction: 'Draw segment AB measuring 9.0 cm across the drafting sheet.',
        instrumentHint: 'ruler',
      },
      {
        title: 'Sweep 4.0 cm arc from A',
        instruction: 'Place the Compass at A with radius 4.0 cm and sweep a wide arc.',
        instrumentHint: 'compass',
      },
      {
        title: 'Sweep 3.5 cm arc from B',
        instruction: 'Place the Compass at B with radius 3.5 cm and sweep toward the first arc.',
        instrumentHint: 'compass',
      },
      {
        title: 'Evaluate and conclude',
        instruction: 'Notice the 1.5 cm gap between the arcs! Click "Confirm Triangle Is Impossible" in the feedback panel.',
        instrumentHint: 'point',
      },
    ],
    reflectionPrompt: 'What is the minimum length BC would need to exceed (keeping AB = 9.0 cm and AC = 4.0 cm) for a triangle to form?',
  },
  {
    id: 'ssa-ambiguous',
    code: 'Task 07 · SSA',
    title: 'Ambiguous Case Discovery (SSA)',
    curriculumNote: 'MPM2D Extension · Sine Law Ambiguity',
    summary: 'Explore why Side-Side-Angle does not guarantee congruence by discovering two distinct intersection points.',
    constraint: {
      type: 'SSA',
      sideAB: 8.0,
      angleA: 35,
      sideBC: 5.5,
    },
    steps: [
      {
        title: 'Draw side AB = 8.0 cm',
        instruction: 'Draw horizontal segment AB measuring 8.0 cm.',
        instrumentHint: 'ruler',
      },
      {
        title: 'Construct ray at ∠A = 35°',
        instruction: 'Centre the Protractor at A aligned with AB, set 35°, and draw a long construction ray.',
        instrumentHint: 'protractor',
      },
      {
        title: 'Sweep 5.5 cm arc from B across the ray',
        instruction: 'Set Compass needle at B with radius 5.5 cm and sweep across the 35° ray. Notice it cuts the ray twice!',
        instrumentHint: 'compass',
      },
      {
        title: 'Form either valid triangle',
        instruction: 'Connect A and B to either intersection point (C₁ for acute, or C₂ for obtuse) to complete a valid construction.',
        instrumentHint: 'segment',
      },
    ],
    reflectionPrompt: 'How are the two possible angles at vertex C related? (Hint: add the acute and obtuse angles at C₁ and C₂.)',
  },
];

export function formatConstraintLatex(c: TriangleConstraint): string {
  switch (c.type) {
    case 'SSS':
      return `AB = ${c.sideAB.toFixed(1)}\\text{ cm},\\quad AC = ${(c.sideAC ?? 5).toFixed(1)}\\text{ cm},\\quad BC = ${(c.sideBC ?? 6).toFixed(1)}\\text{ cm}`;
    case 'SAS':
      return `AB = ${c.sideAB.toFixed(1)}\\text{ cm},\\quad \\angle A = ${Math.round(c.angleA ?? 50)}^\\circ,\\quad AC = ${(c.sideAC ?? 6).toFixed(1)}\\text{ cm}`;
    case 'ASA':
      return `AB = ${c.sideAB.toFixed(1)}\\text{ cm},\\quad \\angle A = ${Math.round(c.angleA ?? 40)}^\\circ,\\quad \\angle B = ${Math.round(c.angleB ?? 65)}^\\circ`;
    case 'SSA':
      return `AB = ${c.sideAB.toFixed(1)}\\text{ cm},\\quad \\angle A = ${Math.round(c.angleA ?? 35)}^\\circ,\\quad BC = ${(c.sideBC ?? 5.5).toFixed(1)}\\text{ cm}`;
  }
}

export function generateWorksheetLatex(
  tasks: Array<{ title: string; constraint: TriangleConstraint; reflectionPrompt?: string }>,
  includeAnswerKey: boolean
): string {
  const header = `\\documentclass[11pt]{article}
\\usepackage[margin=2cm]{geometry}
\\usepackage{amsmath, amssymb}
\\usepackage{enumitem}

\\title{MPM2D: Geometric Triangle Constructions \\\\ \\large Compass, Protractor, and Metric Ruler Investigation}
\\author{Ontario Grade 10 Principles of Mathematics (MPM2D)}
\\date{}

\\begin{document}
\\maketitle

\\noindent\\textbf{Instructions:} Use a metric ruler (cm), compass, and protractor to construct each triangle $\\triangle ABC$ below. Leave all compass arcs and angle construction rays clearly visible. State whether each set of constraints yields a unique triangle, two triangles, or no triangle.

\\begin{enumerate}[label=\\textbf{\\arabic*.}, itemsep=12pt]`;

  const body = tasks
    .map((task) => {
      const given = formatConstraintLatex(task.constraint);
      const reflection = task.reflectionPrompt ? `\n  \\\\ \\textit{Reflection:} ${task.reflectionPrompt}` : '';
      return `  \\item \\textbf{${task.title}} (${task.constraint.type})
  \\[ ${given} \\]${reflection}`;
    })
    .join('\n\n');

  let answerKey = '';
  if (includeAnswerKey) {
    const solutionsText = tasks
      .map((task, idx) => {
        const res = analyzeConstraint(task.constraint);
        if (res.status === 'impossible') {
          return `  \\item \\textbf{No triangle possible.} $${res.mathExpression}$.`;
        }
        const solLines = res.solutions
          .map(
            (s, sIdx) =>
              `${res.solutions.length > 1 ? `\\textit{Case ${sIdx + 1}:} ` : ''}$AB = ${s.sideAB.toFixed(1)}\\text{ cm}$, $AC \\approx ${s.sideAC.toFixed(1)}\\text{ cm}$, $BC \\approx ${s.sideBC.toFixed(1)}\\text{ cm}$; $\\angle A \\approx ${s.angleA.toFixed(1)}^\\circ$, $\\angle B \\approx ${s.angleB.toFixed(1)}^\\circ$, $\\angle C \\approx ${s.angleC.toFixed(1)}^\\circ$; Perimeter $\\approx ${s.perimeter.toFixed(1)}\\text{ cm}$, Area $\\approx ${s.area.toFixed(1)}\\text{ cm}^2$.`
          )
          .join(' \\\\ ');
        return `  \\item \\textbf{${res.status === 'ambiguous' ? 'Two valid triangles (Ambiguous SSA)' : 'Unique triangle'}:} ${solLines} % Task ${idx + 1}`;
      })
      .join('\n');

    answerKey = `\n\\newpage\n\\section*{Teacher Answer Key}\n\\begin{enumerate}[label=\\textbf{\\arabic*.}, itemsep=8pt]\n${solutionsText}\n\\end{enumerate}`;
  }

  return `${header}\n${body}\n\\end{enumerate}${answerKey}\n\\end{document}`;
}
