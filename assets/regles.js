// Version joueur des règles du Conseil de la Cité, d'après le doc des règles v4 (16 déc. 2026).
// Rien de ce qui est réservé au Gardien des Sceaux : ni matériel, ni points ouverts, ni indices sur un rôle.
// Chaque fiche : l'essentiel en tête (lu en 10 secondes), le détail dessous, des mots-clés pour la recherche.
window.CDC_REGLES = {
  version: "Règles v4 · 16 déc. 2026",
  fiches: [
    {
      id: "voter",
      titre: "Voter",
      icone: "urne",
      essentiel: "À 21:20, le Gardien ouvre le vote dans l'appli. Tu as <b>2 minutes</b> pour choisir un candidat à chacun des 3 postes, sur un seul écran. Un seul envoi, <b>définitif</b>.",
      detail: `
        <h4>Le jour du vote</h4>
        <ol>
          <li>Au signal du Gardien, ouvre l'onglet <b>Voter</b>.</li>
          <li>L'écran a 3 sections : Trésorier, Commandant des armées, Maître des Cérémonies.</li>
          <li>Choisis un candidat dans chaque section. Tu peux voter pour 3 candidats différents.</li>
          <li>Appuie sur <b>Envoyer mon vote</b>, puis confirme. Tu ne peux plus changer d'avis.</li>
        </ol>
        <h4>Tes voix</h4>
        <p>Tu votes avec toutes tes voix : <b>1 + l'influence des biens</b> que tu possèdes au moment du vote. L'appli les compte pour toi, d'après le registre du Gardien. Ton nombre de voix ne s'affiche nulle part.</p>
        <h4>Cas particuliers</h4>
        <ul>
          <li><b>Vote délégué</b> : si tu as payé un contrat de ralliement, une section de plus apparaît pour le poste du contrat, avec les voix du rallié. Le rallié ne vote que pour les deux autres postes.</li>
          <li><b>Désargenté·e</b> : tu ne votes plus.</li>
          <li><b>Charme</b> (magie des fées) : pour un poste, les voix d'un joueur comptent double.</li>
          <li><b>Pas de téléphone ou plus de batterie</b> : va voir le Gardien, il enregistre ton vote.</li>
        </ul>
        <h4>Résultat</h4>
        <p>Le Gardien proclame les 3 élus (majorité relative). Personne ne voit les résultats dans l'appli.</p>
        <p><b>Égalité</b> : discours de 30 s pour chaque ex aequo, puis vote à main levée, 1 personne = 1 voix.</p>`,
      voirAussi: ["voix", "candidature", "ralliement", "greffe"],
      motsCles: "vote voter élection élire urne bulletin chrono minute poste postes résultat égalité ex aequo main levée trésorier commandant cérémonies"
    },
    {
      id: "voix",
      titre: "Mes biens et mes voix",
      icone: "sceau",
      essentiel: "Tes voix = <b>1 + l'influence de tes biens</b>. Bien mineur : 0 voix, notable : +1, majeur : +2. C'est la <b>carte titre en main</b> qui fait foi.",
      detail: `
        <table>
          <tr><th>Bien</th><th>Exemple</th><th>Valeur indicative</th><th>Influence</th></tr>
          <tr><td>Mineur</td><td>outils, bijoux, bibelots</td><td>2 à 4 po</td><td>0 voix</td></tr>
          <tr><td>Notable</td><td>boutique, atelier, troupeau</td><td>5 à 8 po</td><td>+1 voix</td></tr>
          <tr><td>Majeur</td><td>domaine, manoir, guilde</td><td>10 po et plus</td><td>+2 voix</td></tr>
        </table>
        <ul>
          <li>Chaque bien est une <b>carte titre de propriété</b> qui porte sa valeur indicative et son influence.</li>
          <li>Un bien appartient à celui qui tient sa carte, pour le vote comme pour les objectifs de fin de partie.</li>
          <li>Le Gardien tient le registre des biens. Les échanges sous le manteau y sont inscrits au <b>passage au greffe</b>, avant le vote.</li>
          <li>Ton nombre de voix n'est écrit ni sur ta fiche ni dans l'appli.</li>
        </ul>`,
      voirAussi: ["greffe", "vente", "voter"],
      motsCles: "voix influence bien biens carte titre propriété mineur notable majeur valeur registre combien"
    },
    {
      id: "candidature",
      titre: "Me présenter",
      icone: "couronne",
      essentiel: "Déclare-toi au Gardien pour <b>un seul poste</b> et paie une <b>caution de 5 po</b>, non remboursée. Candidatures closes à <b>21:05</b>.",
      detail: `
        <ul>
          <li>Trois postes : <b>Trésorier</b>, <b>Commandant des armées</b>, <b>Maître des Cérémonies</b>.</li>
          <li>Les candidatures sont ouvertes dès le début de la soirée.</li>
          <li>Plusieurs candidats d'une même faction peuvent se présenter au même poste.</li>
          <li>Un candidat assassiné perd sa candidature.</li>
          <li><b>Discours</b> après la clôture : 1 min par candidat s'il y a 10 candidats ou moins, 30 s au-delà.</li>
        </ul>`,
      voirAussi: ["voter", "deroule"],
      motsCles: "candidat candidature présenter poste caution discours clôture inscrire se présenter 21:05"
    },
    {
      id: "vente",
      titre: "Vendre ou acheter un bien",
      icone: "balance",
      essentiel: "Deux façons : l'<b>acte de vente</b> enregistré (témoin, prix au moins égal à la valeur indicative) ou l'échange <b>sous le manteau</b> (prix libre, aucune protection).",
      detail: `
        <h4>Acte de vente</h4>
        <ul>
          <li>Un bien contre une somme en po, signé par le vendeur, l'acheteur et un témoin.</li>
          <li><b>Prix minimum garanti</b> : le vendeur reçoit au moins la valeur indicative inscrite sur la carte titre. Le Gardien refuse un acte à un prix inférieur.</li>
          <li>La carte titre change de mains au dépôt de l'acte auprès du Gardien.</li>
          <li>Un acte enregistré ne peut pas être annulé (seule exception : la magie Mirage).</li>
        </ul>
        <h4>Sous le manteau</h4>
        <ul>
          <li>Échange ou vente de la main à la main, sans acte ni témoin, à prix libre : moins cher ou bien plus cher que la valeur indicative.</li>
          <li>Rien n'est enregistré sur le moment, rien ne prouve l'accord. La magie Mirage ne peut pas le viser.</li>
          <li>C'est la carte titre en main qui fait foi.</li>
          <li>Tout est régularisé au <b>passage au greffe</b>, avant le vote.</li>
        </ul>`,
      voirAussi: ["greffe", "voix", "argent"],
      motsCles: "vendre vente acheter achat acte témoin prix minimum garanti manteau échange troc carte titre"
    },
    {
      id: "greffe",
      titre: "Passage au greffe",
      icone: "plume",
      essentiel: "À la clôture des candidatures (21:05), si tu as obtenu un bien <b>sous le manteau</b>, déclare-le au Gardien, carte titre en main.",
      detail: `
        <p>Le Gardien met son registre à jour. Ainsi, le décompte des voix et la vérification des objectifs se font sur l'état réel des biens.</p>`,
      voirAussi: ["vente", "voix"],
      motsCles: "greffe registre déclarer déclaration régulariser manteau 21:05"
    },
    {
      id: "ralliement",
      titre: "Contrat de ralliement",
      icone: "poignee",
      essentiel: "Tu paies un joueur pour qu'il change de <b>faction publique</b>. Le contrat nomme <b>un poste</b> : pour ce poste, c'est toi qui votes avec ses voix. Un joueur ne peut être rallié qu'<b>une fois</b>.",
      detail: `
        <ul>
          <li>Disponible pour tous les joueurs, utilisation libre. Le contrat est déposé auprès du Gardien.</li>
          <li>Le rallié compte désormais dans sa nouvelle faction publique.</li>
          <li><b>Vote délégué</b> : pour le poste nommé, le payeur vote à la place du rallié, avec les voix du rallié. Le rallié vote lui-même pour les deux autres postes.</li>
          <li>Un joueur ne peut signer qu'un seul contrat de ralliement comme bénéficiaire.</li>
          <li><b>Sans effet sur une faction secrète.</b></li>
        </ul>`,
      voirAussi: ["voter", "factions", "fees"],
      motsCles: "ralliement rallier rallié changer de camp faction acheter un joueur vote délégué délégation contrat payeur"
    },
    {
      id: "assassinat",
      titre: "Assassinat",
      icone: "dague",
      essentiel: "Remplis un contrat (cible, condition d'exécution) et paie <b>5 po</b> au Gardien. La condition se réalise <b>en public, sans contact physique</b>. La victime devient <b>désargentée</b>.",
      detail: `
        <h4>Le contrat</h4>
        <ol>
          <li>L'exécutant remplit le contrat (cible, condition d'exécution) et paie 5 po au Gardien.</li>
          <li>Le Gardien valide la condition : une action réalisable en public, sans contact physique.</li>
          <li>Quand la condition est remplie, l'exécutant le signale discrètement au Gardien, qui vérifie.</li>
          <li>Le Gardien annonce l'assassinat 2 à 4 minutes plus tard, pour qu'on ne puisse pas le relier à l'exécutant.</li>
        </ol>
        <ul>
          <li>Un seul contrat actif à la fois par joueur.</li>
          <li>Plus d'assassinat après l'appel au vote.</li>
        </ul>
        <h4>Être désargenté·e</h4>
        <ul>
          <li>Ruinée et rayée des listes de la cité, la victime perd son droit de vote et sa candidature éventuelle.</li>
          <li>Elle reste dans la partie : elle parle, négocie, répand des rumeurs et peut servir de témoin, mais n'achète plus rien.</li>
          <li><b>Héritage</b> : elle peut léguer 1 ou 2 de ses biens à une personne qu'elle désigne, par l'intermédiaire du Gardien.</li>
          <li>Les biens non légués sont mis aux enchères par le Gardien au moment suivant de la partie.</li>
          <li>Son argent revient à la banque.</li>
        </ul>`,
      voirAussi: ["fees", "voter"],
      motsCles: "assassinat assassiner tuer meurtre tueur contrat cible victime mort désargenté désargentée héritage léguer enchères"
    },
    {
      id: "factions",
      titre: "Factions et victoires",
      icone: "blason",
      essentiel: "Factions publiques : <b>Royalistes, Libertaires, Neutres</b>. Une faction gagne si au moins <b>1 siège</b> est occupé par l'un des siens (2 sièges ou plus : grande victoire). Chacun a aussi un <b>objectif personnel</b>.",
      detail: `
        <h4>Factions publiques</h4>
        <p>Écrite sur ta fiche. Tu peux la révéler ou la cacher.</p>
        <h4>Factions secrètes</h4>
        <p>Environ 1 joueur sur 5 pour chacune. Le joueur garde sa faction publique comme couverture.</p>
        <table>
          <tr><th>Faction</th><th>Victoire</th><th>Particularité</th></tr>
          <tr><td>Mercenaires</td><td>Au moins 2 des 3 sièges occupés par des mercenaires</td><td>Caisse noire de 10 po en plus de leur fortune</td></tr>
          <tr><td>Fées</td><td>Les 3 sièges vont à 1 Royaliste, 1 Libertaire et 1 Neutre (faction réelle)</td><td>Une magie à usage unique par fée</td></tr>
        </table>
        <h4>Faction réelle</h4>
        <ul>
          <li>Faction secrète si tu en as une, sinon faction publique (éventuellement modifiée par un ralliement).</li>
          <li>Un mercenaire ou une fée élu ne compte ni comme royaliste, ni comme libertaire, ni comme neutre.</li>
          <li><b>Une faction secrète ne change jamais.</b></li>
        </ul>
        <h4>Victoire personnelle</h4>
        <p>Chaque joueur a un objectif personnel vérifiable par le Gardien à la fin (posséder un bien, finir avec X po, faire élire quelqu'un…). Le Gardien annonce qui l'a rempli.</p>
        <p>Ton <b>bien à obtenir</b> ne compte que si tu le possèdes <b>à la fin de la partie</b> : l'avoir eu puis revendu ou perdu ne suffit pas.</p>`,
      voirAussi: ["fees", "ralliement", "voix"],
      motsCles: "faction factions royaliste royalistes libertaire libertaires neutre neutres mercenaire mercenaires fée fées secrète réelle victoire gagner objectif personnel siège"
    },
    {
      id: "fees",
      titre: "Magies des fées",
      icone: "etoile",
      essentiel: "Chaque fée a <b>une</b> magie, utilisable <b>une seule fois</b>, qu'elle signale discrètement au Gardien.",
      detail: `
        <table>
          <tr><th>Magie</th><th>Effet</th></tr>
          <tr><td>Bouclier</td><td>Annule un contrat d'assassinat visant la fée ou un joueur choisi, avant son exécution</td></tr>
          <tr><td>Clairvoyance</td><td>Le Gardien révèle en privé à la fée la faction réelle d'un joueur</td></tr>
          <tr><td>Charme</td><td>Pour le vote d'un poste, les voix d'un joueur choisi comptent double</td></tr>
          <tr><td>Silence</td><td>Un candidat perd son discours</td></tr>
          <tr><td>Mirage</td><td>Annule un acte de vente ou un contrat de ralliement au moment de son dépôt</td></tr>
        </table>`,
      voirAussi: ["factions", "assassinat", "voter"],
      motsCles: "fée fées magie magies sort bouclier clairvoyance charme silence mirage protéger annuler"
    },
    {
      id: "argent",
      titre: "Argent et pots-de-vin",
      icone: "piece",
      essentiel: "Les pièces sont physiques, le Gardien tient la banque. Les <b>pots-de-vin sont autorisés</b> : l'argent circule de main à main, sans contrat.",
      detail: `
        <table>
          <tr><th>Classe</th><th>Fortune de départ</th></tr>
          <tr><td>Pauvre</td><td>5 po</td></tr>
          <tr><td>Modeste</td><td>10 po</td></tr>
          <tr><td>Aisée</td><td>15 po</td></tr>
          <tr><td>Mercenaire</td><td>Fortune de sa couverture + 10 po de caisse noire</td></tr>
        </table>
        <p>Une promesse de vote achetée n'engage que l'honneur de celui qui la vend.</p>`,
      voirAussi: ["vente", "candidature"],
      motsCles: "argent pièce pièces po or fortune banque riche pauvre pot-de-vin pots-de-vin corruption payer acheter un vote"
    },
    {
      id: "deroule",
      titre: "Déroulé de la soirée",
      icone: "sablier",
      essentiel: "Jeu libre de 19:40 à 21:05. Clôture des candidatures à <b>21:05</b>, vote à <b>21:20</b>, proclamation à 21:30.",
      detail: "__DEROULE__",
      voirAussi: ["evenements", "candidature", "voter"],
      motsCles: "déroulé programme horaire heure planning soirée quand étape fin"
    },
    {
      id: "evenements",
      titre: "Événements",
      icone: "journal",
      essentiel: "Deux éditions de <b>Lady Whistledown</b> (20:00 et 20:45) et un <b>concours d'éloquence</b> à 20:55 : le vainqueur gagne <b>8 po</b>.",
      detail: `
        <ul>
          <li><b>Lady Whistledown</b> : journal à potins, rumeurs vraies et fausses sur les personnages (factions, ventes, alliances). Jamais sur les personnes réelles.</li>
          <li><b>Concours d'éloquence</b> : joutes sur des sujets absurdes, vainqueur désigné à l'applaudimètre.</li>
        </ul>`,
      voirAussi: ["deroule"],
      motsCles: "événement événements lady whistledown journal potin potins rumeur rumeurs éloquence concours joute applaudimètre"
    },
    {
      id: "principe",
      titre: "Le jeu en bref",
      icone: "rose",
      essentiel: "La cité renouvelle son Conseil : <b>3 postes</b> à pourvoir. Tous votent, chacun peut se présenter. Promesses, pots-de-vin et coups bas sont permis.",
      detail: `
        <ul>
          <li>Ta <b>fiche de personnage</b>, ouverte au signal : métier, classe, fortune, biens, faction publique, faction secrète éventuelle, bien à obtenir, objectif personnel, et pour certains un atout.</li>
          <li>Le <b>Gardien des Sceaux</b> (le meneur de jeu) assiste au Conseil sans en être membre et ne vote pas. Il tient la banque, enregistre les contrats, gère le vote et arbitre.</li>
          <li>Tous les contrats sont déposés auprès du Gardien, qui les enregistre. Un acte enregistré ne peut pas être annulé (seule exception : la magie Mirage).</li>
          <li>Joueurs majeurs uniquement.</li>
        </ul>`,
      voirAussi: ["factions", "voter", "deroule"],
      motsCles: "principe règle règles but histoire conseil gardien sceaux meneur fiche personnage atout contrat"
    }
  ],
  // Déroulé du mar. 5 janv. 2027 (heure de Paris).
  date: "2027-01-05",
  deroule: [
    ["19:00", "Accueil, tirage des rôles, remise des fiches scellées et des pièces"],
    ["19:30", "Ouverture du Conseil, ouverture des fiches, règles en 10 min"],
    ["19:40", "Jeu libre : négociations, ventes, contrats, candidatures"],
    ["20:00", "Lady Whistledown n°1, puis jeu libre"],
    ["20:45", "Lady Whistledown n°2"],
    ["20:55", "Concours d'éloquence"],
    ["21:05", "Clôture des candidatures, passage au greffe, discours des candidats"],
    ["21:20", "Vote des 3 postes en même temps"],
    ["21:30", "Proclamation, révélations, débriefing"],
    ["22:00", "Fin"]
  ]
};
