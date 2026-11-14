import fs from 'node:fs/promises';
import ts from 'typescript';
const files=['src/main.ts','src/ui.ts','src/glossary.ts','index.html'];
const inventory=[];
for(const file of files){
 const source=await fs.readFile(file,'utf8');
 const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
 function visit(node){
  if(ts.isStringLiteralLike(node)||[ts.SyntaxKind.TemplateHead,ts.SyntaxKind.TemplateMiddle,ts.SyntaxKind.TemplateTail].includes(node.kind)){
   const text=node.text??'';
   for(const fragment of text.split(/<[^>]*>/g).map(t=>t.trim())){
    if(fragment.length>=3&&/[À-ÿ]|\b(?:vous|votre|mon|ma|mes|des|une|les|pour|étude|études|pas|avec|sans|quoi|qui|Parler|Comprendre|Préparer|Copier|Retour|Observer|Tester|Imprimer|Écouter|Ajouter)\b/i.test(fragment)&&!/[{}]|=>|data-|class=|return|querySelector|\\s\+/.test(fragment)) inventory.push({file,text:fragment});
   }
  }
  ts.forEachChild(node,visit);
 }
 visit(ast);
}
const unique=[...new Map(inventory.map(x=>[x.text,x])).values()];
const brief=`Tu es le seul auteur et rédacteur final des textes d'interface du prototype Eclaire, en français. Codex écrit seulement le code. Tu dois finaliser les textes existants pour qu'ils deviennent une copie explicitement revue et assumée par Claude.\n\nLe lecteur a environ 50 à 60 ans, vient de recevoir un diagnostic ou aide un proche, et lit avec peu d'énergie sur un téléphone. Eclaire lui montre des études cliniques qui recrutent dans des centres en France, explique leur sens, puis prépare un courrier et une fiche pour son médecin. Le design est une page éditoriale claire, crème et pêche, avec de grands titres à empattements. Le ton est calme, poli, sur « vous », sans promesse, sans exclamation. Une idée par phrase, au plus deux courtes lignes quand possible. Les titres doivent expliquer leur fonction immédiatement. L'interface permet aussi de chercher pour un proche.\n\nLes résumés médicaux sont des données déjà fournies et contrôlées. Ne les réécris pas. Ne rajoute aucun fait médical. Le registre est un instantané du 14 novembre 2026. Les critères complets, la disponibilité des centres et la participation sont à confirmer par l'équipe. Les réponses de la personne restent en mémoire de l'onglet, sans stockage, cookies ou analytics. Le micro et la lecture audio utilisent le navigateur.\n\nVoici l'inventaire des fragments statiques d'interface, comprenant quelques fragments de phrases entre interpolations. Les fonctions dynamiques complètent ces fragments. Certains textes viennent déjà du brief du propriétaire ; tu peux les adopter tels quels. Revois tout l'inventaire, prends la responsabilité éditoriale des formulations finales. Ne propose pas de modifications purement cosmétiques aux boutons standard. Pour tout texte nécessitant une correction, propose trois variantes courtes et indique la meilleure. Pour les autres textes, confirme explicitement leur approbation dans approvedUnchanged. Ne réécris jamais les citations du registre, les identifiants, les liens, les valeurs de données.\n\nRetourne UNIQUEMENT un objet JSON valide, sans markdown, avec la forme : {"editor":"Claude Opus", "approvedUnchanged":true, "replacements":[{"old":"fragment exact", "variants":["variante 1","variante 2","variante 3"],"selected":0,"reason":"raison courte"}],"concerns":["limites ou problème factuel à vérifier"]}. Les remplacements sont du texte, pas du code. Évite les guillemets doubles à l'intérieur des textes si possible.\n\nInventaire :\n${JSON.stringify(unique,null,2)}`;
await fs.writeFile('.tmp/copy-brief.txt',brief);
await fs.writeFile('.tmp/copy-inventory.json',JSON.stringify(unique,null,2));
console.log(`${unique.length} fragments, ${brief.length} characters.`);
