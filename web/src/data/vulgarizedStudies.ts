// Pre-compiled plain-language patient titles and summaries for studies
// Sourced from hackathon reference texts and Dmitrii prototype pereskazy

export interface VulgarizedStudy {
  title: string
  summary?: string
  type: 'OBSERVATIONAL' | 'INTERVENTIONAL'
  placebo?: boolean
}

export const VULGARIZED_STUDIES: Record<string, VulgarizedStudy> = {
  "NCT02861781": {
    "title": "Obésité sévère : mieux comprendre le diabète grâce aux prélèvements pendant l'opération",
    "summary": "Du sang et des tissus prélevés pendant une chirurgie de l'obésité servent à étudier le diabète de type 2.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT03821636": {
    "title": "Deux façons d'opérer l'obésité comparées pour le diabète de type 2",
    "summary": "Une étude française compare deux bypass gastriques sur la rémission du diabète de type 2.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT04442334": {
    "title": "Foie gras non alcoolique : un registre européen pour mieux suivre la maladie",
    "summary": "Une étude européenne observe des adultes atteints de foie gras non alcoolique pendant plusieurs années.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT04583800": {
    "title": "Diabète de type 2 : quels risques pour le cœur et la mémoire ?",
    "summary": "Une étude suit des adultes diabétiques pour repérer les risques pour le cœur et la mémoire.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT04786262": {
    "title": "Diabète de type 1 et hypoglycémies graves : deux traitements à l'étude",
    "summary": "Cette étude teste VX-880 et VX-017 chez des adultes ayant des hypoglycémies graves.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT05153070": {
    "title": "Diabète de type 1 récent : ciclosporine puis interleukine-2 à faible dose ?",
    "summary": "Une étude teste la ciclosporine, puis l'interleukine-2 ou un placebo, dans le diabète récent.",
    "type": "INTERVENTIONAL",
    "placebo": true
  },
  "NCT05325710": {
    "title": "Un suivi par une infirmière peut-il aider à prévenir le diabète ?",
    "summary": "Une étude compare un suivi infirmier tous les 4 mois au suivi habituel.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT05516576": {
    "title": "Réduire l'estomac par endoscopie : quel effet sur le diabète ?",
    "summary": "ESTIME compare une réduction de l'estomac par endoscopie au traitement habituel du diabète.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT05633810": {
    "title": "Colchicine et aspirine pour protéger le cœur avec un diabète ?",
    "summary": "Une étude teste la colchicine et l'aspirine chez des personnes avec un diabète de type 2.",
    "type": "INTERVENTIONAL",
    "placebo": true
  },
  "NCT05651724": {
    "title": "Comment mieux repérer la MASLD chez les médecins de proximité ?",
    "summary": "Une étude européenne suit pendant 5 ans des adultes à risque de MASLD.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT05651919": {
    "title": "Diabète et cœur : que peuvent révéler certains globules blancs ?",
    "summary": "Une étude compare certains globules blancs selon le diabète et l'état du cœur.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT05663515": {
    "title": "Exénatide et diabète de type 2 : quel risque pour le pancréas ?",
    "summary": "Une étude européenne compare le risque de cancer du pancréas selon le médicament du diabète.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT06047262": {
    "title": "Le dapansutrile, une nouvelle option pour le diabète de type 2 ?",
    "summary": "Une étude compare le dapansutrile à un faux médicament pendant 26 semaines.",
    "type": "INTERVENTIONAL",
    "placebo": true
  },
  "NCT06192693": {
    "title": "Diabète après une chirurgie de l'obésité : que teste l'étude DRIFTER ?",
    "summary": "L'étude compare des gélules de selles de donneurs sains à un placebo.",
    "type": "INTERVENTIONAL",
    "placebo": true
  },
  "NCT06451757": {
    "title": "Le sonlicromanol peut-il réduire la fatigue liée à la mutation m.3243A>G ?",
    "summary": "Une étude compare le sonlicromanol à un placebo chez des adultes porteurs de m.3243A>G.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT06567990": {
    "title": "Diabète de type 2 : comment suivre l'évolution du foie ?",
    "summary": "Une étude française suit l'évolution d'une maladie du foie chez des personnes diabétiques.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT06579404": {
    "title": "Une pompe à insuline automatique pour le diabète de type 2 ?",
    "summary": "Une étude teste à domicile un système qui règle l'insuline automatiquement.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT06600555": {
    "title": "Sleeve ou bypass : quelle opération pour le diabète de type 2 ?",
    "summary": "Une étude compare 2 opérations chez des adultes avec un diabète de type 2 et une obésité.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT06614101": {
    "title": "Mesurer le sucre dans le sang grâce au souffle ?",
    "summary": "Des mesures du souffle sont recueillies pour développer un appareil qui calcule le sucre sanguin.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT06630182": {
    "title": "NCT06630182",
    "summary": "",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT06738849": {
    "title": "Une application pour aider à calculer les doses d'insuline",
    "summary": "Cette étude compare l'application EkiYou V2 aux méthodes habituelles chez des adultes sous insuline.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT06875167": {
    "title": "Pompe à insuline automatisée : quelle qualité de vie entre 2 et 6 ans ?",
    "summary": "L'étude Diablife suit des enfants de 2 à 6 ans qui commencent une pompe automatisée.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT06959797": {
    "title": "Une pompe à insuline automatique pour le diabète de type 2 ?",
    "summary": "Une étude compare deux façons d'utiliser une pompe à insuline dans le diabète de type 2.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT06969391": {
    "title": "Diabète de type 2 et migration : comment voyez-vous l'alimentation ?",
    "summary": "Des migrants avec un diabète de type 2 parlent de l'alimentation dans leurs soins.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT06984185": {
    "title": "Diabète de type 1 chez l'enfant : un test sur papier buvard ?",
    "summary": "Un test sur papier buvard est comparé à une prise de sang classique chez l'enfant.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT07005986": {
    "title": "Diabète de type 2 : une prise de sang pour comprendre le calcium des artères ?",
    "summary": "L'étude mesure une substance du sang et le calcium dans les artères.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07064473": {
    "title": "Le vicadrostat peut-il réduire les risques pour le cœur ?",
    "summary": "L'étude compare le vicadrostat ou un faux comprimé, chacun pris avec l'empagliflozine.",
    "type": "INTERVENTIONAL",
    "placebo": true
  },
  "NCT07118098": {
    "title": "Diabète de type 1 : une prise de sang pour les proches",
    "summary": "Une prise de sang recherche des auto-anticorps liés au DT1, une forme de diabète.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT07300293": {
    "title": "Metformine avant la réanimation : quel lien avec la survie ?",
    "summary": "L'étude MALA compare la survie en réanimation selon une prise antérieure de metformine.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT07351045": {
    "title": "Enith1 : un traitement hebdomadaire pour gérer le poids ?",
    "summary": "L'étude compare l'énicépatide, donné chaque semaine, à un placebo chez des adultes.",
    "type": "INTERVENTIONAL",
    "placebo": true
  },
  "NCT07351058": {
    "title": "Diabète de type 2 et poids : un traitement hebdomadaire testé",
    "summary": "L'étude compare l'enicepatide à un placebo pour le poids, avec un diabète de type 2.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07392437": {
    "title": "Diabète de type 2 : quel poids sur le moral ?",
    "summary": "À Nice, une étude par questionnaires mesure la détresse liée au diabète de type 2.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07457580": {
    "title": "Téplizumab et diabète de type 1 : que montrent les dossiers médicaux ?",
    "summary": "Une étude relit les dossiers de personnes traitées par téplizumab pour décrire leur suivi.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT07564414": {
    "title": "CagriSema ou sémaglutide : quel traitement pour perdre du poids ?",
    "summary": "Une étude compare 2 doses de CagriSema et le sémaglutide chez des personnes obèses.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07595549": {
    "title": "Une injection par mois contre le surpoids : que teste VESPER-6 ?",
    "summary": "Cette étude compare le bérobénatide, injecté une fois par mois, à un placebo.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07604922": {
    "title": "Comment mesurer le sang dans les petits vaisseaux ?",
    "summary": "Une étude teste deux appareils non invasifs qui examinent la circulation dans les petits vaisseaux.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07784725": {
    "title": "AZD6234 : un médicament en injection testé contre le surpoids",
    "summary": "Une étude compare l'effet sur le poids d'AZD6234, injecté chaque semaine, à celui d'un faux médicament.",
    "type": "INTERVENTIONAL",
    "placebo": true
  },
  "NCT02948972": {
    "title": "Opérer l'intestin avant une fécondation in vitro aide-t-il à être enceinte ?",
    "summary": "Des chercheurs comparent une opération avant fécondation in vitro et la fécondation in vitro seule.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT03555903": {
    "title": "Comment vont les femmes opérées d'une endométriose profonde, une maladie du ventre ?",
    "summary": "Une étude suit pendant 5 ans la qualité de vie et la fertilité de femmes opérées.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT03622983": {
    "title": "Cancer ou maladie du bas-ventre : garder des prélèvements pour la recherche",
    "summary": "Des chercheurs rassemblent des morceaux de tissu et des informations médicales sur ces maladies.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT04177511": {
    "title": "Stimuler l'oreille pour calmer des douleurs du bas du ventre ?",
    "summary": "Une étude teste un petit appareil posé sur l'oreille contre des douleurs du bas du ventre qui durent.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT04356664": {
    "title": "Une piqûre d'hormone avant le transfert d'un embryon congelé aide-t-elle ?",
    "summary": "Une étude compare deux façons de préparer l'utérus avant le transfert d'un embryon congelé.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT04481321": {
    "title": "Deux maladies de l'utérus s'aggravent-elles avec le temps ?",
    "summary": "Un suivi de 10 ans pour mieux comprendre deux maladies de l'utérus.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT04704115": {
    "title": "Gros kyste sur un ovaire : le vider peut-il éviter qu'il revienne ?",
    "summary": "Une étude en France suit des femmes ayant un gros kyste sur un ovaire.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT05779462": {
    "title": "Observer comment bougent les organes du bas du ventre",
    "summary": "Cette étude observe comment bougent les organes du bas du ventre chez certaines femmes.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT06211569": {
    "title": "Des maladies de l'utérus chez les femmes qui conservent leurs ovules ?",
    "summary": "Une échographie cherche deux maladies liées à l'utérus chez des femmes qui conservent leurs ovules.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT06245512": {
    "title": "Le sang des règles peut-il aider à repérer l'endométriose, une maladie douloureuse ?",
    "summary": "Des chercheurs cherchent des signes de l'endométriose dans le sang des règles.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT06331676": {
    "title": "Recréer en laboratoire la paroi de l'utérus : pourquoi faire ?",
    "summary": "Des chercheurs veulent recréer la paroi de l'utérus en laboratoire pour étudier les traitements hormonaux.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT06356831": {
    "title": "Boules d'endométriose dans la paroi du ventre : suivre deux traitements",
    "summary": "Un registre national suit pendant 3 ans des femmes opérées ou traitées par le froid.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT06392997": {
    "title": "Un test de salive pour repérer des maladies de l'utérus et des ovaires ?",
    "summary": "Des chercheurs analysent la salive pour mieux reconnaître des maladies de l'utérus et des ovaires.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT06426316": {
    "title": "Maux de tête répétés et défenses du corps : que montre le sang ?",
    "summary": "Une seule prise de sang pour comparer les défenses du corps de femmes, avec ou sans migraine.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT06445179": {
    "title": "Enlever l'utérus avec l'aide d'un robot : moins de problèmes ?",
    "summary": "Cette étude compare deux façons d'enlever l'utérus pour voir laquelle cause moins de problèmes.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT06502548": {
    "title": "Comprendre pourquoi un tissu de l'utérus pousse hors de l'utérus",
    "summary": "Des chercheurs étudient des cellules prélevées pendant une opération, chez des femmes entre 18 et 45 ans.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT06553989": {
    "title": "Des gestes doux sur le ventre pour mieux vivre après l'opération ?",
    "summary": "Une étude teste des gestes faits à la main sur le ventre après une opération chez la femme.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT06655584": {
    "title": "Un casque d'images et de sons pour moins d'angoisse en consultation ?",
    "summary": "Des chercheurs testent si ce casque diminue l'angoisse avant un rendez-vous chez le gynécologue.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT06820450": {
    "title": "Endométriose, un tissu de l'utérus qui pousse ailleurs : étudier les hormones",
    "summary": "Des chercheurs comparent les hormones de femmes ayant ou non une endométriose.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT06864494": {
    "title": "Une protéine peut-elle aider à repérer tôt une maladie de l'utérus ?",
    "summary": "Des chercheurs mesurent une protéine chez des femmes avec ou sans maladie de l'utérus.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT06997809": {
    "title": "Endométriose, maladie douloureuse : faut-il repérer la douleur avant l'opération ?",
    "summary": "Cette étude compare deux façons de préparer l'opération chez des femmes ayant une endométriose douloureuse.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07004959": {
    "title": "Poche de liquide sur l'ovaire : alcool ou opération ?",
    "summary": "Une étude compare deux traitements d'une poche de liquide douloureuse sur un ovaire.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07053982": {
    "title": "Un nouvel examen pour repérer l'endométriose, une maladie douloureuse du ventre ?",
    "summary": "Des chercheurs testent un examen d'images avant une opération de l'endométriose.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07119060": {
    "title": "Kyste de l'ovaire et désir d'enfant : 3 opérations comparées",
    "summary": "Une étude compare 3 façons d'opérer un kyste de l'ovaire chez des femmes voulant un enfant.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07134023": {
    "title": "Douleurs au ventre dues à l'endométriose : un programme d'accompagnement peut-il aider ?",
    "summary": "Des ateliers et des appels d'une infirmière sont comparés aux soins habituels.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07151274": {
    "title": "Règles douloureuses : une maladie des tissus de soutien joue-t-elle un rôle ?",
    "summary": "Des femmes avec ou sans cette maladie notent en ligne la douleur de leurs règles.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT07179419": {
    "title": "Comment vont, sur 5 ans, les femmes traitées par ultrasons à l'intestin ?",
    "summary": "Une étude suit chaque année des femmes déjà soignées par ultrasons au bout de l'intestin.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT07243587": {
    "title": "Endométriose, une maladie qui touche le ventre : un suivi sur 10 ans",
    "summary": "Pendant 10 ans, des questionnaires suivent les symptômes, la vie quotidienne et les grossesses des patientes.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT07393295": {
    "title": "De petits courants électriques contre les douleurs du bas-ventre ?",
    "summary": "Une étude compare deux réglages d'un appareil électrique contre des douleurs du bas-ventre.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07429773": {
    "title": "Douleurs durables au bas du ventre : que peut montrer le sang ?",
    "summary": "Des chercheurs étudient les défenses du corps chez des femmes ayant des douleurs au bas du ventre.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07469007": {
    "title": "Opérer un tissu qui pousse hors de l'utérus : quel effet sur les ovaires ?",
    "summary": "L'étude compare la réserve d'ovules de femmes opérées ou non pendant 12 mois.",
    "type": "INTERVENTIONAL",
    "placebo": true
  },
  "NCT07471373": {
    "title": "Endométriose, une maladie de l'utérus : un lien avec les pesticides et les microbes ?",
    "summary": "Des chercheurs comparent des prélèvements de femmes avec ou sans endométriose, une maladie de l'utérus.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07472842": {
    "title": "Douleurs du bas du ventre : quel suivi après les urgences ?",
    "summary": "Une étude regarde ce qui se passe 3 mois après une visite aux urgences gynécologiques.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07560852": {
    "title": "Un test de salive pour une maladie liée à l'utérus : quel effet au quotidien ?",
    "summary": "L'étude observe si un test de salive pour une maladie liée à l'utérus change la vie des femmes.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT07683468": {
    "title": "Un kit pour mieux gérer la douleur pendant les rapports sexuels ?",
    "summary": "Ce projet teste un kit à utiliser soi-même contre la douleur pendant les rapports sexuels.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT07864883": {
    "title": "Des images en relief pour préparer l'opération d'une maladie du ventre ?",
    "summary": "Des chercheurs étudient des images en relief pour préparer l'opération d'une maladie féminine du ventre.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT07882498": {
    "title": "Comment évolue la douleur après une opération pour une maladie douloureuse du ventre ?",
    "summary": "Une étude suit pendant 6 mois la douleur de femmes opérées d'endométriose.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT04879329": {
    "title": "Un nouveau traitement cible HER2 qui change la donne dans le cancer de la vessie",
    "summary": "Évaluer si un traitement par anticorps conjugué (disitamab vedotin) peut mieux contrôler les cancers de la vessie et des voies urinaires qui expriment le marqueur HER2, en stade avancé ou métastatique.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT05766735": {
    "title": "Comment faire chuter vos pics de sucre après les repas (testé avec un capteur)",
    "summary": "Tester un programme personnalisé (GEM) pour réduire les pics de sucre après les repas grâce à l'alimentation, l'activité physique et un capteur de glucose en continu, chez des personnes récemment diagnostiquées.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT03572335": {
    "title": "Pourquoi les poumons des personnes vivant avec le VIH s’essoufflent plus vite ?",
    "summary": "Étude observationnelle pour mieux comprendre pourquoi la capacité des poumons à transférer l'oxygène vers le sang (DLco) est diminuée chez certaines personnes vivant avec le VIH, et identifier des marqueurs de risque.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT04555135": {
    "title": "L’IA qui repère les polypes mieux qu’un médecin pendant une coloscopie",
    "summary": "Tester un logiciel d'intelligence artificielle (EndoVigilant) qui aide les gastro-entérologues à repérer plus de polypes pendant les coloscopies de dépistage ou de surveillance à faible risque.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT00876135": {
    "title": "Pourquoi les nageurs de haut niveau toussent et ont du mal à respirer ?",
    "summary": "Comprendre les problèmes respiratoires fréquents chez les nageurs intensifs et évaluer si le salbutamol (Ventolin) est réellement utile chez les sportifs qui ont des tests positifs mais peu ou pas de symptômes au quotidien.",
    "type": "INTERVENTIONAL",
    "placebo": true
  },
  "NCT00276835": {
    "title": "Une nouvelle combinaison (IL-2 + génistéine) qui booste l’immunité contre les cancers métastatiques",
    "summary": "Tester l'association de l'interleukine-2 (immunothérapie) avec la génistéine (composé issu du soja) pour stimuler les défenses immunitaires chez des patients atteints de mélanome ou de cancer du rein métastatique.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT01827956": {
    "title": "Cancer ORL : peut-on prévoir qui répondra mieux au cetuximab ?",
    "summary": "Vérifier si certaines variations génétiques (FCGR2A, FCGR3A) permettent de prédire quels patients répondent le mieux au cetuximab dans les cancers épidermoïdes des voies aérodigestives supérieures (VADS) en rechute ou métastatiques. 121 patients inclus.",
    "type": "OBSERVATIONAL",
    "placebo": false
  },
  "NCT02300233": {
    "title": "Triglycérides très élevés : un nouveau traitement peut-il vraiment les faire baisser ?",
    "summary": "Évaluer l'efficacité du volanesorsen, un traitement par injection, pour faire baisser un taux de triglycérides très élevé (au moins 500 mg/dL) chez des patients pour qui les mesures habituelles ne suffisaient pas toujours. 114 participants inclus.",
    "type": "INTERVENTIONAL",
    "placebo": true
  },
  "NCT04133311": {
    "title": "Glaucome : un collyre sans conservateur peut-il mieux protéger les yeux ?",
    "summary": "Comparer DE-130A, une nouvelle formulation sans conservateur du latanoprost, au collyre de référence Xalatan® pour faire baisser la pression oculaire chez des patients atteints de glaucome à angle ouvert ou d'hypertension oculaire. 386 participants inclus.",
    "type": "INTERVENTIONAL",
    "placebo": false
  },
  "NCT02979899": {
    "title": "Angiosarcome : ajouter un nouveau traitement au pazopanib est-il vraiment utile ?",
    "summary": "Tester si l'ajout du TRC105 au pazopanib améliore le contrôle d'un angiosarcome avancé, un cancer rare des vaisseaux sanguins ou lymphatiques, par rapport au pazopanib utilisé seul. 128 participants inclus.",
    "type": "INTERVENTIONAL",
    "placebo": false
  }
};

export function getVulgarizedStudy(registryId: string): VulgarizedStudy | undefined {
  return VULGARIZED_STUDIES[registryId]
}
