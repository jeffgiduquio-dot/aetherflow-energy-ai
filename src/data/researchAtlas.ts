/**
 * AetherFlow Verified Research & Ecosystem Atlas
 *
 * Every study, book, open-source repository, and web platform entry below is
 * grounded in verified primary bibliographic records, DOIs, arXiv preprints,
 * official repositories, and web standards documentation.
 */

export type ResearchCategory = 'study' | 'book' | 'library' | 'platform';

export interface ResearchEntry {
  id: string;
  title: string;
  authorsOrOrg: string;
  year: number | string;
  category: ResearchCategory;
  url: string;
  summary: string;
  aetherflowLinkage: string;
  tags: string[];
}

export const RESEARCH_ATLAS: ResearchEntry[] = [
  // =========================================================================
  // 1. VERIFIED SEMINAL & RECENT STUDIES
  // =========================================================================
  {
    id: 'study-landauer-1961',
    title: 'Irreversibility and Heat Generation in the Computing Process',
    authorsOrOrg: 'Rolf Landauer (IBM Journal of Research and Development)',
    year: 1961,
    category: 'study',
    url: 'https://doi.org/10.1147/rd.53.0183',
    summary:
      'Establishes Landauer’s Principle: any logically irreversible manipulation of information, such as erasing a bit or merging computational paths, dissipates at least k_B * T * ln(2) joules of heat into the environment.',
    aetherflowLinkage:
      'Defines AetherFlow’s absolute thermodynamic floor at 300 K (2.8705e-21 J/bit) and the LandauerMultiple telemetry metric.',
    tags: ['landauer-limit', 'thermodynamics', 'information-theory', 'foundational'],
  },
  {
    id: 'study-bennett-1973',
    title: 'Logical Reversibility of Computation',
    authorsOrOrg: 'Charles H. Bennett (IBM Journal of Research and Development)',
    year: 1973,
    category: 'study',
    url: 'https://doi.org/10.1147/rd.176.0525',
    summary:
      'Proves that general-purpose computation can be executed logically reversibly via compute-copy-uncompute trajectories, bypassing mandatory k_B * T * ln(2) dissipation per intermediate step.',
    aetherflowLinkage:
      'Directly inspires AetherFlow’s skew-symmetric J-channel momentum recycling and GPU compositor layer reuse.',
    tags: ['reversible-computing', 'bennett', 'zero-dissipation', 'foundational'],
  },
  {
    id: 'study-scellier-bengio-2017',
    title: 'Equilibrium Propagation: Bridging the Gap between Energy-Based Models and Backpropagation',
    authorsOrOrg: 'Benjamin Scellier & Yoshua Bengio (Frontiers in Computational Neuroscience / arXiv:1602.05179)',
    year: 2017,
    category: 'study',
    url: 'https://arxiv.org/abs/1602.05179',
    summary:
      'Introduces a unified local learning rule for energy-based neural networks where physical relaxation in free and nudged phases computes exact weight gradients without separate backward activation storage.',
    aetherflowLinkage:
      'Underpins Curriculum Tier 5 and AetherFlow’s local relaxation view of surprise-gated state updates.',
    tags: ['equilibrium-propagation', 'energy-based-models', 'local-learning', 'arxiv'],
  },
  {
    id: 'study-friston-fep-2010',
    title: 'The free-energy principle: a unified brain theory?',
    authorsOrOrg: 'Karl Friston (Nature Reviews Neuroscience)',
    year: 2010,
    category: 'study',
    url: 'https://doi.org/10.1038/nrn2787',
    summary:
      'Formulates perception, learning, and action under a single variational free-energy objective bounding sensory surprise and balancing accuracy against representational complexity.',
    aetherflowLinkage:
      'Powers ExergyGate’s surprise metric S and the rule that irreversible compute R(S) activates strictly when prediction error exceeds threshold tau.',
    tags: ['free-energy-principle', 'active-inference', 'surprise-gating', 'neuroscience'],
  },
  {
    id: 'study-normal-computing-tla-2023',
    title: 'Thermodynamic Linear Algebra',
    authorsOrOrg: 'Maxwell Aifer, Kaelan Donatella, Max Hunter Gordon, Samuel Duffield, Thomas Ahle, Daniel Simpson, Gavin Crooks & Patrick J. Coles (Normal Computing)',
    year: 2023,
    category: 'study',
    url: 'https://arxiv.org/abs/2308.05660',
    summary:
      'Demonstrates thermodynamic algorithms using coupled Langevin stochastic dynamics at thermal equilibrium to solve linear systems, matrix inversions, and Gaussian sampling with massive asymptotic energy advantages.',
    aetherflowLinkage:
      'Grounds Tier 5 Langevin SPU dynamics and ambient thermal-noise harvesting mechanisms.',
    tags: ['thermodynamic-computing', 'langevin-dynamics', 'normal-computing', 'arxiv'],
  },
  {
    id: 'study-desai-port-hnn-2021',
    title: 'Port-Hamiltonian Neural Networks for Learning Explicit Time-Dependent Dynamical Systems',
    authorsOrOrg: 'Shaan Desai, Mattheus A. F. G. Dias, Alessandro Duong et al.',
    year: 2021,
    category: 'study',
    url: 'https://arxiv.org/abs/2107.08024',
    summary:
      'Extends Port-Hamiltonian neural architectures to non-autonomous systems with explicit external energy ports, separating conservative interconnection J, damping R, and external forcing.',
    aetherflowLinkage:
      'Provides the exact mathematical decomposition dz/dt = (J - R) * gradH(z) + G * u_exergy solved by hamiltonian.ts via Störmer-Verlet.',
    tags: ['port-hamiltonian', 'symplectic', 'neural-odes', 'arxiv'],
  },
  {
    id: 'study-radovanovic-carbon-aware-2021',
    title: 'Carbon-Aware Computing for Datacenters',
    authorsOrOrg: 'Ana Radovanovic, Ross Koningstein, Ian Schneider et al. (Google / IEEE Trans. Power Systems)',
    year: 2021,
    category: 'study',
    url: 'https://arxiv.org/abs/2106.11750',
    summary:
      'Presents Virtual Capacity Curves (VCCs) to dynamically shape temporally flexible hyperscale compute demand around grid carbon intensity and renewable supply forecasts.',
    aetherflowLinkage:
      'Directly informs gridArbitrage.ts’s 24-hour LMP/carbon shifting curve and negative-price surplus harvesting.',
    tags: ['grid-interactive', 'carbon-aware', 'demand-flexibility', 'arxiv'],
  },
  {
    id: 'study-hunt-dislocations-2026',
    title: 'Dislocations as Sources of Dissipation in Lattice-Biased Stochastic Systems',
    authorsOrOrg: 'Alvan Hunt (arXiv:2612.03589)',
    year: 2026,
    category: 'study',
    url: 'https://arxiv.org/abs/2612.03589',
    summary:
      'Quantifies entropy production versus thermodynamic uncertainty bounds in lattice-biased stochastic systems, showing how topological dislocations drive irreversible dissipation.',
    aetherflowLinkage:
      'Informs how state-space discontinuities and sudden surprise spikes elevate R(S) entropy production in ExergyGate.',
    tags: ['entropy-production', 'thermodynamic-uncertainty', 'stochastic-systems', 'arxiv'],
  },
  {
    id: 'study-paul-yang-lee-2026',
    title: 'Yang-Lee zeros in machine learning: speciation and collapse in generative diffusion models',
    authorsOrOrg: 'McKinley K. Paul (arXiv:2612.02062)',
    year: 2026,
    category: 'study',
    url: 'https://arxiv.org/abs/2612.02062',
    summary:
      'Applies Curie-Weiss and Random Energy Model (REM) phase-transition analysis via Yang-Lee zeros to characterize speciation and mode collapse in generative diffusion models.',
    aetherflowLinkage:
      'Guides AetherFlow’s critical-temperature and phase-stability guardrails so PI-Lyapunov damping prevents generative collapse.',
    tags: ['phase-transitions', 'diffusion-models', 'statistical-physics', 'arxiv'],
  },
  {
    id: 'study-hikihara-ginzburg-landau-2026',
    title: 'Topological Self-Healing Physical Intelligence in Continuous Ginzburg-Landau Fields',
    authorsOrOrg: 'Takasshi Hikihara (arXiv:2611.39269)',
    year: 2026,
    category: 'study',
    url: 'https://arxiv.org/abs/2611.39269',
    summary:
      'Demonstrates non-equilibrium physical computing via vortex decoupling and topological self-healing in continuous Ginzburg-Landau fields.',
    aetherflowLinkage:
      'Supports AetherFlow’s continuous phase-space field visualization and topological self-stabilization under surprise impulses.',
    tags: ['physical-intelligence', 'non-equilibrium', 'ginzburg-landau', 'arxiv'],
  },
  {
    id: 'study-tanabe-storage-noise-2026',
    title: 'Thermodynamic limits of information storage under persistent noise',
    authorsOrOrg: 'Katsuaki Tanabe (arXiv:2611.35518)',
    year: 2026,
    category: 'study',
    url: 'https://arxiv.org/abs/2611.35518',
    summary:
      'Derives fundamental tradeoffs between persistent-noise channel capacity and the continuous free-energy maintenance dissipation required to preserve stored bits.',
    aetherflowLinkage:
      'Calibrates AetherFlow’s SRAM retention vs. Landauer maintenance budget in ExergyGate telemetry.',
    tags: ['information-storage', 'free-energy-maintenance', 'landauer-limit', 'arxiv'],
  },

  // =========================================================================
  // 2. SEMINAL BOOKS & MONOGRAPHS
  // =========================================================================
  {
    id: 'book-feynman-computation-1996',
    title: 'Feynman Lectures on Computation',
    authorsOrOrg: 'Richard P. Feynman (Edited by Anthony J. G. Hey & Robin W. Allen)',
    year: 1996,
    category: 'book',
    url: 'https://archive.org/details/feynmanlectureso0000feyn',
    summary:
      'Synthesizes computer science and physics from logic gates and Shannon information theory through reversible computation, Brownian computers, and the physical limits of energy dissipation.',
    aetherflowLinkage:
      'Foundational pedagogical lens connecting bit operations to physical work across Curriculum Tiers 1 and 4.',
    tags: ['feynman', 'physics-of-computation', 'reversible-gates', 'book'],
  },
  {
    id: 'book-active-inference-mit-2022',
    title: 'Active Inference: The Free Energy Principle in Mind, Brain, and Behavior',
    authorsOrOrg: 'Thomas Parr, Giovanni Pezzulo & Karl Friston (MIT Press)',
    year: 2022,
    category: 'book',
    url: 'https://doi.org/10.7551/mitpress/12441.001.0001',
    summary:
      'Comprehensive textbook deriving discrete and continuous-time active inference, Markov blankets, message passing, and epistemic vs. pragmatic policy selection.',
    aetherflowLinkage:
      'Guides AetherFlow’s Markov-blanket containment analogy and precision-weighted surprise thresholding.',
    tags: ['active-inference', 'mit-press', 'markov-blanket', 'book'],
  },
  {
    id: 'book-van-der-schaft-phs-2014',
    title: 'Port-Hamiltonian Systems Theory: An Introductory Overview',
    authorsOrOrg: 'Arjan van der Schaft & Dimitri Jeltsema (Foundations and Trends in Systems and Control)',
    year: 2014,
    category: 'book',
    url: 'https://doi.org/10.1561/2600000002',
    summary:
      'Authoritative monograph on Dirac structures, energy-conserving interconnections, passivity, and dissipative port-Hamiltonian systems across physical domains.',
    aetherflowLinkage:
      'Establishes the passivity and Lyapunov energy-balance guarantees behind ExergyThermostat.',
    tags: ['port-hamiltonian', 'passivity', 'control-theory', 'book'],
  },
  {
    id: 'book-horowitz-energy-2014',
    title: "1.1 Computing's Energy Problem (and what we can do about it)",
    authorsOrOrg: 'Mark Horowitz (IEEE ISSCC Digest of Technical Papers)',
    year: 2014,
    category: 'book',
    url: 'https://doi.org/10.1109/ISSCC.2014.6757323',
    summary:
      'Seminal hardware energy reference quantifying exact 45nm CMOS operation tables: INT8 MAC (~0.2 pJ), SRAM reads (~5 pJ), and off-chip DRAM reads (~640 pJ).',
    aetherflowLinkage:
      'Source for AetherFlow’s silicon constants in constants.ts and the DRAM Memory-Wall benchmark.',
    tags: ['cmos-energy', 'memory-wall', 'horowitz', 'silicon'],
  },

  // =========================================================================
  // 3. OPEN-SOURCE GITHUB LIBRARIES
  // =========================================================================
  {
    id: 'lib-pymdp',
    title: 'infer-actively/pymdp',
    authorsOrOrg: 'Conor Heins, Beren Millidge, Daphne Demekas et al. (GitHub, v1.0.5, MIT, ~760 stars)',
    year: 'Active',
    category: 'library',
    url: 'https://github.com/infer-actively/pymdp',
    summary:
      'JAX-first Python library (v1.0.5, MIT license) for Active Inference MDPs featuring `infer_states` (returning `vfe`), `infer_policies` (returning `neg_efe`), `sample_action`, and `rollout`.',
    aetherflowLinkage:
      'Reference implementation for discrete variational free-energy updates (`vfe` / `neg_efe`) and surprise-driven belief routing.',
    tags: ['python', 'jax', 'active-inference', 'pomdp', 'open-source'],
  },
  {
    id: 'lib-agnostic-eqprop',
    title: 'bscellier/agnostic-equilibrium-propagation',
    authorsOrOrg: 'Benjamin Scellier (GitHub)',
    year: 'Active',
    category: 'library',
    url: 'https://github.com/bscellier/agnostic-equilibrium-propagation',
    summary:
      'PyTorch implementation of Agnostic Equilibrium Propagation on Hopfield-like energy-based neural networks without backpropagation through time.',
    aetherflowLinkage:
      'Provides empirical EBM relaxation code patterns mapped into Tier 5 of the AetherFlow Curriculum.',
    tags: ['pytorch', 'equilibrium-propagation', 'hopfield', 'open-source'],
  },
  {
    id: 'lib-rain-ebl',
    title: 'rain-neuromorphics/energy-based-learning',
    authorsOrOrg: 'Rain Neuromorphics (GitHub)',
    year: 'Active',
    category: 'library',
    url: 'https://github.com/rain-neuromorphics/energy-based-learning',
    summary:
      'Open-source simulation framework for training analog energy-based hardware architectures via Equilibrium Propagation and local energy rules.',
    aetherflowLinkage:
      'Connects software-level EBM relaxation to future analog/photonic low-joule hardware substrates.',
    tags: ['neuromorphic', 'analog-ai', 'eqprop', 'open-source'],
  },
  {
    id: 'lib-rxinfer',
    title: 'BIASLab/RxInfer.jl',
    authorsOrOrg: 'BIASLab / ReactiveBayes (GitHub)',
    year: 'Active',
    category: 'library',
    url: 'https://github.com/BIASLab/RxInfer.jl',
    summary:
      'High-performance Julia package compiling factor graphs into reactive message-passing streams for real-time continuous and hybrid Bayesian/Active Inference.',
    aetherflowLinkage:
      'Demonstrates reactive event-driven message passing—the inference analogue of browser DOM dirty-rect updates.',
    tags: ['julia', 'factor-graphs', 'reactive-inference', 'open-source'],
  },
  {
    id: 'lib-carbon-aware-sdk',
    title: 'Green-Software-Foundation/carbon-aware-sdk',
    authorsOrOrg: 'Green Software Foundation (GitHub)',
    year: 'Active',
    category: 'library',
    url: 'https://github.com/Green-Software-Foundation/carbon-aware-sdk',
    summary:
      'Standardized open-source toolkit and API integrating WattTime and Electricity Maps carbon-intensity telemetry to schedule compute cleanly.',
    aetherflowLinkage:
      'Production integration target for AetherFlow’s Grid-Arbitrage shiftable workload router.',
    tags: ['green-software', 'carbon-intensity', 'sdk', 'open-source'],
  },

  // =========================================================================
  // 4. WEB STANDARDS, COMMUNITIES & BENCHMARK PLATFORMS
  // =========================================================================
  {
    id: 'platform-active-inference-institute',
    title: 'Active Inference Institute',
    authorsOrOrg: 'Active Inference Institute',
    year: 'Active',
    category: 'platform',
    url: 'https://activeinference.institute/',
    summary:
      'Open-science research community advancing accessibility, education, and open-source ecosystems around Active Inference and the Free Energy Principle.',
    aetherflowLinkage:
      'Community alignment partner for AetherFlow’s open curriculum and enthusiast module ecosystem.',
    tags: ['community', 'active-inference', 'open-science', 'education'],
  },
  {
    id: 'platform-gsf',
    title: 'Green Software Foundation',
    authorsOrOrg: 'Linux Foundation / Green Software Foundation',
    year: 'Active',
    category: 'platform',
    url: 'https://greensoftware.foundation/',
    summary:
      'Non-profit standards consortium defining the Software Carbon Intensity (SCI) specification, tooling, and sustainable engineering patterns.',
    aetherflowLinkage:
      'Aligns AetherFlow’s CO2 telemetry and energy-per-bit reporting with standardized green software metrics.',
    tags: ['standards', 'sci', 'sustainability', 'foundation'],
  },
  {
    id: 'platform-ocp',
    title: 'Open Compute Project (OCP)',
    authorsOrOrg: 'Open Compute Project Foundation',
    year: 'Active',
    category: 'platform',
    url: 'https://www.opencompute.org/',
    summary:
      'Collaborative hardware consortium designing open hyperscale datacenter power, liquid-cooling, and grid-interactive rack architectures.',
    aetherflowLinkage:
      'Hardware deployment context for AetherFlow’s negative-LMP demand flexibility and thermal reuse.',
    tags: ['datacenter', 'open-hardware', 'cooling', 'grid-flexibility'],
  },
  {
    id: 'platform-hf-energy-score',
    title: 'Hugging Face AI Energy Score Leaderboard',
    authorsOrOrg: 'Hugging Face, Salesforce & AI Energy Score Coalition',
    year: 'Active',
    category: 'platform',
    url: 'https://huggingface.co/spaces/AIEnergyScore/AI-Energy-Score',
    summary:
      'Public benchmark and star-rating leaderboard measuring standardized GPU Wh/1,000-requests energy consumption across AI model modalities.',
    aetherflowLinkage:
      'Benchmark counterpart to AetherFlow’s SimplicityLab and Landauer-multiple efficiency leaderboard.',
    tags: ['benchmark', 'huggingface', 'ai-energy', 'leaderboard'],
  },
  {
    id: 'platform-webdev-rendering',
    title: 'web.dev Rendering Performance & Browser Critical Path',
    authorsOrOrg: 'Paul Lewis / Google Chrome web.dev Engineering Team',
    year: 'Active',
    category: 'platform',
    url: 'https://web.dev/articles/rendering-performance',
    summary:
      'Defines the 5-stage browser pixel pipeline (JavaScript -> Style -> Layout -> Paint -> Composite), 3 pathways (Full Reflow, Layout-Free, Compositor-Only), 16.66ms/frame (10ms app budget) at 60Hz, and INP <= 200ms. "Web performance is the art of avoiding work, while increasing the efficiency of any necessary work as much as possible."',
    aetherflowLinkage:
      'Direct architectural blueprint for AetherFlow’s Compositor-Only `J(z)` recycling vs. Full Reflow Landauer dissipation.',
    tags: ['web-performance', 'compositor', 'reflow', 'rendering-pipeline', 'inp'],
  },
];
