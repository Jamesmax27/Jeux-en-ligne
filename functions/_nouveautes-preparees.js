// ==========================================================================
// Nouveautés préparées (docs/cadrage-fidelisation.md, section 14.16)
//
// Annonces écrites à l'avance, à la demande du propriétaire (17 décembre 2026 :
// « mets les annonces directement dans le site, dans les 5 langues »). Elles sont
// ajoutées une seule fois à la table nouveautes par semerNouveautes
// (functions/_nouveautes.js), à la première requête qui prépare les tables du profil
// après la mise en ligne. Chaque annonce a une clé : une fois ajoutée (ou sautée parce
// qu'une annonce du même titre français, posée à la main, couvre déjà sa période : sans
// fin, ou qui finit après son début), sa clé est notée dans la table
// nouveautes_graines et elle n'est plus jamais ajoutée, même si le propriétaire l'efface
// ou la modifie dans /idees (onglet « Nouveautés ») : c'est là qu'on les retouche.
//
// Ajouter une annonce ici : nouvelle clé (jamais réutiliser une clé), textes contrôlés
// par controlerNouveaute (longueurs du bloc « Nouveautés » de public/profil-reglages.js ;
// tests : scripts/tester-profil.mjs). Dates en UTC (heure de Paris − 1 h en hiver).
// Une annonce plus récente (début plus tard) passe devant les autres ; après la croix,
// la suivante s'affiche à la visite d'après (public/nouveautes.js).
// ==========================================================================

const t = (titre, texte, details) => ({ titre, texte, details });

export const NOUVEAUTES_PREPAREES = [
  // Annonce n° 2 du 12 décembre 2026 (podium réservé aux joueurs avec un pseudo). Sautée
  // si le propriétaire l'a déjà posée à la main (même titre français).
  {
    cle: '2026-12-podium-pseudo',
    cible: 'sans-pseudo', action: 'pseudo', rappel: 3,
    debut: '2026-12-14T00:00:00Z', fin: null,
    textes: {
      fr: t('Podium : il te faut un pseudo',
        'Désormais, seuls les joueurs avec un pseudo montent sur le podium et reçoivent une médaille. Choisis le tien !',
        'Seuls les joueurs qui ont choisi un pseudo montent sur les podiums de la semaine et du mois, et reçoivent une médaille au classement.\n\nSans pseudo, tu restes dans le classement des 100 meilleurs sous le nom « Joueur » suivi de ton numéro, mais sans médaille ni podium.\n\nChoisir ton pseudo est gratuit et ne prend que quelques secondes.'),
      en: t('Podium: you need a nickname',
        'From now on, only players with a nickname make the podium and get a medal. Choose yours!',
        'Only players who have chosen a nickname make the weekly and monthly podiums and get a medal on the leaderboard.\n\nWithout a nickname, you stay in the top 100 as "Player" followed by your number, but with no medal and no podium.\n\nChoosing your nickname is free and only takes a few seconds.'),
      es: t('Podio: necesitas un apodo',
        'A partir de ahora, solo los jugadores con apodo suben al podio y reciben una medalla. ¡Elige el tuyo!',
        'Solo los jugadores que eligieron un apodo suben a los podios de la semana y del mes, y reciben una medalla en la clasificación.\n\nSin apodo, sigues en la clasificación de los 100 mejores con el nombre «Jugador» y tu número, pero sin medalla ni podio.\n\nElegir tu apodo es gratis y solo toma unos segundos.'),
      pt: t('Pódio: você precisa de um apelido',
        'Agora, só os jogadores com apelido sobem ao pódio e ganham uma medalha. Escolha o seu!',
        'Só os jogadores que escolheram um apelido sobem aos pódios da semana e do mês e ganham uma medalha no ranking.\n\nSem apelido, você continua no ranking dos 100 melhores com o nome "Jogador" e o seu número, mas sem medalha nem pódio.\n\nEscolher seu apelido é grátis e leva só alguns segundos.'),
      de: t('Siegertreppchen nur mit Spielernamen',
        'Ab jetzt kommen nur Spieler mit Spielernamen aufs Siegertreppchen und bekommen eine Medaille. Wähle deinen!',
        'Nur Spieler mit eigenem Spielernamen kommen aufs Siegertreppchen der Woche und des Monats und bekommen eine Medaille in der Rangliste.\n\nOhne Spielernamen bleibst du als „Spieler“ mit deiner Nummer in der Rangliste der besten 100, aber ohne Medaille und ohne Siegertreppchen.\n\nDeinen Spielernamen zu wählen ist kostenlos und dauert nur ein paar Sekunden.'),
    },
  },

  // Rendez-vous du lundi : le podium de la semaine se fige le lundi à 00:00 UTC (01:00 à
  // Paris, dimanche après-midi ou soir en Amérique : « dimanche » en en, es, pt).
  {
    cle: '2026-12-podium-chaque-semaine',
    cible: 'avec-pseudo', action: 'classement', rappel: 7,
    debut: '2026-12-17T23:00:00Z', fin: null,
    textes: {
      fr: t('Le podium se joue chaque semaine',
        'Le podium de la semaine se décide chaque dimanche soir. Joue avant pour y monter !',
        'Chaque semaine, les trois premiers du classement général montent sur le podium : ils gagnent un trophée dans leur profil et portent une couronne à côté de leur pseudo pendant la semaine suivante.\n\nLe podium est figé dans la nuit de dimanche à lundi, puis un nouveau classement commence. Les podiums passés restent visibles sous le classement.'),
      en: t('The podium is decided every week',
        'The weekly podium is settled every Sunday. Play before then to climb onto it!',
        'Every week, the top three of the overall leaderboard make the podium: they get a trophy in their profile and wear a crown next to their nickname for the following week.\n\nThe podium is locked in on Sunday, then a new leaderboard begins. Past podiums stay visible under the leaderboard.'),
      es: t('El podio se juega cada semana',
        'El podio de la semana se decide cada domingo. ¡Juega antes para subir a él!',
        'Cada semana, los tres primeros de la clasificación general suben al podio: ganan un trofeo en su perfil y llevan una corona junto a su apodo durante la semana siguiente.\n\nEl podio se cierra el domingo y luego empieza una nueva clasificación. Los podios anteriores siguen visibles debajo de la clasificación.'),
      pt: t('O pódio se decide toda semana',
        'O pódio da semana é decidido todo domingo. Jogue antes para subir nele!',
        'Toda semana, os três primeiros do ranking geral sobem ao pódio: ganham um troféu no perfil e usam uma coroa ao lado do apelido durante a semana seguinte.\n\nO pódio é fechado no domingo e depois começa um novo ranking. Os pódios anteriores continuam visíveis embaixo do ranking.'),
      de: t('Das Siegertreppchen wird jede Woche vergeben',
        'Das Siegertreppchen der Woche wird jeden Sonntagabend entschieden. Spiel vorher, um hinaufzukommen!',
        'Jede Woche kommen die besten drei der Gesamtrangliste aufs Siegertreppchen: Sie bekommen eine Trophäe in ihrem Profil und tragen in der Woche danach eine Krone neben ihrem Spielernamen.\n\nDas Siegertreppchen wird in der Nacht von Sonntag auf Montag festgelegt, dann beginnt eine neue Rangliste. Frühere Siegertreppchen bleiben unter der Rangliste sichtbar.'),
    },
  },

  // Vacances de Noël : jeux à plusieurs (19/12 00:00 → 25/12 00:00, heure de Paris).
  {
    cle: '2026-12-famille',
    cible: 'tous', action: 'multijoueur', rappel: 2,
    debut: '2026-12-18T23:00:00Z', fin: '2026-12-24T23:00:00Z',
    textes: {
      fr: t('Joue en famille à Noël',
        'Frères, sœurs, cousins : jouez ensemble, chacun sur son téléphone. Des robots prennent les places libres.',
        'Pendant les vacances, réunis ta famille autour d\'un jeu à plusieurs : chacun joue sur son téléphone, sa tablette ou son ordinateur, dans la même pièce ou à distance.\n\nDans la plupart des jeux, des robots prennent les places libres : vous pouvez jouer à deux comme à plusieurs. Dans certains jeux, crée une partie privée et donne son code à tes cousins pour jouer ensemble.\n\nTous ces jeux sont dans la rubrique « Multijoueur » de l\'accueil.'),
      en: t('Play with your family this Christmas',
        'Brothers, sisters, cousins: play together, each on your own phone. Robots fill the empty seats.',
        'During the holidays, get your family together around a multiplayer game: everyone plays on their own phone, tablet or computer, in the same room or far apart.\n\nIn most games, robots fill the empty seats, so you can play with two players or more. In some games, create a private game and give its code to your cousins so you can play together.\n\nAll these games are in the "Multiplayer" section of the home page.'),
      es: t('Juega en familia en Navidad',
        'Hermanos, hermanas, primos: jueguen juntos, cada uno en su teléfono. Unos robots ocupan los lugares libres.',
        'En las vacaciones, reúne a tu familia alrededor de un juego multijugador: cada uno juega en su teléfono, su tableta o su computadora, en la misma habitación o a distancia.\n\nEn la mayoría de los juegos, unos robots ocupan los lugares libres: pueden jugar dos personas o más. En algunos juegos, crea una partida privada y dales su código a tus primos para jugar juntos.\n\nTodos estos juegos están en la sección «Multijugador» de la página de inicio.'),
      pt: t('Jogue em família no Natal',
        'Irmãos, irmãs, primos: joguem juntos, cada um no seu celular. Robôs ocupam os lugares vagos.',
        'Nas férias, reúna a família em volta de um jogo multijogador: cada um joga no seu celular, tablet ou computador, na mesma sala ou à distância.\n\nNa maioria dos jogos, robôs ocupam os lugares vagos: dá para jogar em dois ou em mais. Em alguns jogos, crie uma partida privada e passe o código para os seus primos jogarem com você.\n\nTodos esses jogos estão na seção "Multijogador" da página inicial.'),
      de: t('Spiel an Weihnachten mit der Familie',
        'Geschwister, Cousins und Cousinen: Spielt zusammen, jeder auf seinem Handy. Roboter übernehmen freie Plätze.',
        'Hol in den Ferien die Familie zu einem Mehrspieler-Spiel zusammen: Jeder spielt auf seinem Handy, Tablet oder Computer, im selben Raum oder von weit weg.\n\nIn den meisten Spielen übernehmen Roboter die freien Plätze: Ihr könnt zu zweit oder zu mehreren spielen. In manchen Spielen erstellst du eine private Partie und gibst deinen Cousins und Cousinen den Code, damit ihr zusammen spielt.\n\nAlle diese Spiele findest du im Bereich „Mehrspieler“ auf der Startseite.'),
    },
  },

  // Nouveau téléphone à Noël : code de sauvegarde (24/12 18:00 → 4/1 00:00, heure de Paris).
  {
    cle: '2026-12-nouveau-telephone',
    cible: 'tous', action: 'code', rappel: 3,
    debut: '2026-12-24T17:00:00Z', fin: '2027-01-03T23:00:00Z',
    textes: {
      fr: t('Nouveau téléphone à Noël ?',
        'Garde ta progression : crée ton code de sauvegarde, puis entre-le sur ton nouvel appareil.',
        'Ton code de sauvegarde, ce sont 4 mots. Entre-les sur un autre téléphone, une tablette ou un ordinateur : tu y retrouves ton pseudo, ton niveau, tes badges, tes étoiles et la plupart de tes parties en cours.\n\nLe code se crée dans ton profil en quelques secondes. Note-le sur papier et garde-le pour toi : avec ce code, n\'importe qui pourrait jouer avec ton profil.'),
      en: t('New phone for Christmas?',
        'Keep your progress: create your save code, then enter it on your new device.',
        'Your save code is 4 words. Enter them on another phone, tablet or computer to get back your nickname, level, badges, stars and most of your games in progress.\n\nYou create the code in your profile in a few seconds. Write it down on paper and keep it to yourself: with this code, anyone could play with your profile.'),
      es: t('¿Teléfono nuevo en Navidad?',
        'Conserva tu progreso: crea tu código de guardado y luego escríbelo en tu nuevo dispositivo.',
        'Tu código de guardado son 4 palabras. Escríbelas en otro teléfono, tableta o computadora y recuperas tu apodo, tu nivel, tus insignias, tus estrellas y la mayoría de tus partidas en curso.\n\nEl código se crea en tu perfil en unos segundos. Anótalo en un papel y no se lo des a nadie: con este código, cualquiera podría jugar con tu perfil.'),
      pt: t('Celular novo no Natal?',
        'Guarde seu progresso: crie seu código de salvamento e depois digite-o no seu novo aparelho.',
        'Seu código de salvamento são 4 palavras. Digite-as em outro celular, tablet ou computador e você recupera seu apelido, seu nível, seus emblemas, suas estrelas e a maioria das suas partidas em andamento.\n\nO código é criado no seu perfil em poucos segundos. Anote-o num papel e não passe para ninguém: com esse código, qualquer pessoa poderia jogar com o seu perfil.'),
      de: t('Neues Handy zu Weihnachten?',
        'Behalte deinen Fortschritt: Erstelle deinen Speichercode und gib ihn auf deinem neuen Gerät ein.',
        'Dein Speichercode besteht aus 4 Wörtern. Gib sie auf einem anderen Handy, Tablet oder Computer ein: Dort findest du deinen Spielernamen, dein Level, deine Abzeichen, deine Sterne und die meisten deiner laufenden Spiele wieder.\n\nDen Code erstellst du in wenigen Sekunden in deinem Profil. Schreib ihn auf Papier und behalte ihn für dich: Mit diesem Code könnte jeder mit deinem Profil spielen.'),
    },
  },

  // Nouvel an : le classement du mois repart à zéro (1/1 01:00 → 8/1 01:00, heure de Paris).
  {
    cle: '2027-01-bonne-annee',
    cible: 'tous', action: 'classement', rappel: 3,
    debut: '2027-01-01T00:00:00Z', fin: '2027-01-08T00:00:00Z',
    textes: {
      fr: t('Bonne année : le classement repart à zéro',
        'Nouveau mois, nouveau classement : tout le monde repart de zéro. À toi le podium de janvier !',
        'Le 1er janvier, le classement du mois recommence : chaque joueur repart de zéro. Celui de la semaine recommence chaque lundi.\n\nDans le classement du mois, les trois premiers de décembre portent une couronne d\'or, d\'argent ou de bronze à côté de leur pseudo, et le premier gagne le cadre « Couronne ».\n\nPour monter sur un podium, de la semaine ou du mois, il faut avoir choisi un pseudo.'),
      en: t('Happy New Year: the leaderboard starts over',
        'New month, new leaderboard: everyone starts from zero. Go for the January podium!',
        'On January 1, the monthly leaderboard starts over: every player starts from zero. The weekly one starts over every Monday.\n\nIn the monthly leaderboard, December\'s top three wear a gold, silver or bronze crown next to their nickname, and the winner gets the "Crown" frame.\n\nTo make a podium, weekly or monthly, you need to have chosen a nickname.'),
      es: t('¡Feliz año nuevo! La clasificación vuelve a cero',
        'Nuevo mes, nueva clasificación: todos empiezan desde cero. ¡El podio de enero te espera!',
        'El 1 de enero, la clasificación del mes vuelve a empezar: cada jugador parte de cero. La de la semana vuelve a empezar cada lunes.\n\nEn la clasificación del mes, los tres primeros de diciembre llevan una corona de oro, plata o bronce junto a su apodo, y el primero gana el marco «Corona».\n\nPara subir a un podio, de la semana o del mes, necesitas haber elegido un apodo.'),
      pt: t('Feliz Ano-Novo: o ranking recomeça do zero',
        'Novo mês, novo ranking: todo mundo começa do zero. O pódio de janeiro está esperando por você!',
        'Em 1º de janeiro, o ranking do mês recomeça: cada jogador volta ao zero. O da semana recomeça toda segunda-feira.\n\nNo ranking do mês, os três primeiros de dezembro usam uma coroa de ouro, prata ou bronze ao lado do apelido, e o primeiro ganha a moldura "Coroa".\n\nPara subir a um pódio, da semana ou do mês, você precisa ter escolhido um apelido.'),
      de: t('Frohes neues Jahr: Die Rangliste beginnt neu',
        'Neuer Monat, neue Rangliste: Alle fangen bei null an. Hol dir das Siegertreppchen im Januar!',
        'Am 1. Januar beginnt die Monatsrangliste neu: Alle Spieler fangen bei null an. Die Wochenrangliste beginnt jeden Montag neu.\n\nIn der Monatsrangliste tragen die besten drei vom Dezember eine goldene, silberne oder bronzene Krone neben ihrem Spielernamen, und der Erste bekommt den Rahmen „Krone“.\n\nAufs Siegertreppchen, ob in der Woche oder im Monat, kommst du nur mit einem Spielernamen.'),
    },
  },

  // Formulaire public de demandes (8/1 01:00 → 22/1 01:00, heure de Paris).
  {
    cle: '2027-01-propose-ton-idee',
    cible: 'tous', action: 'proposer', rappel: 3,
    debut: '2027-01-08T00:00:00Z', fin: '2027-01-22T00:00:00Z',
    textes: {
      fr: t('Ton idée peut devenir un jeu',
        'Tu rêves d\'un jeu qui n\'existe pas encore ? Raconte-nous ton idée : les meilleures sont fabriquées et publiées.',
        'Décris ton jeu en quelques phrases : ce qu\'on y fait, où il se passe, pour quel âge. Chaque idée est lue ; les meilleures entrent dans la liste des jeux à fabriquer, puis arrivent sur le site.\n\nSeulement des idées originales : pas de personnages de films, de dessins animés ou de jeux connus.\n\nLe même formulaire sert aussi à signaler un bug ou à demander une amélioration d\'un jeu.'),
      en: t('Your idea could become a game',
        'Dreaming of a game that doesn\'t exist yet? Tell us your idea: the best ones get made and published.',
        'Describe your game in a few sentences: what you do in it, where it takes place, and what age it\'s for. Every idea is read; the best ones join the list of games to make, then arrive on the site.\n\nOriginal ideas only: no characters from well-known movies, cartoons or games.\n\nYou can also use the same form to report a bug or ask for a game to be improved.'),
      es: t('Tu idea puede convertirse en un juego',
        '¿Sueñas con un juego que todavía no existe? Cuéntanos tu idea: las mejores se crean y se publican.',
        'Describe tu juego en unas pocas frases: qué se hace, dónde pasa y para qué edad es. Leemos cada idea; las mejores entran en la lista de juegos por crear y luego llegan al sitio.\n\nSolo ideas originales: nada de personajes de películas, dibujos animados o juegos conocidos.\n\nEl mismo formulario también sirve para informar de un error o pedir que se mejore un juego.'),
      pt: t('Sua ideia pode virar um jogo',
        'Sonha com um jogo que ainda não existe? Conte sua ideia para a gente: as melhores são criadas e publicadas.',
        'Descreva seu jogo em poucas frases: o que se faz nele, onde ele se passa e para qual idade. Cada ideia é lida; as melhores entram na lista de jogos a criar e depois chegam ao site.\n\nSó ideias originais: nada de personagens de filmes, desenhos animados ou jogos conhecidos.\n\nO mesmo formulário também serve para relatar um bug ou pedir uma melhoria em um jogo.'),
      de: t('Deine Idee kann ein Spiel werden',
        'Träumst du von einem Spiel, das es noch nicht gibt? Erzähl uns deine Idee: Die besten werden gebaut und veröffentlicht.',
        'Beschreib dein Spiel in ein paar Sätzen: Was man darin macht, wo es spielt und für welches Alter es ist. Jede Idee wird gelesen; die besten kommen auf die Liste der Spiele, die gebaut werden, und erscheinen dann auf der Seite.\n\nNur eigene Ideen: keine Figuren aus bekannten Filmen, Zeichentrickserien oder Spielen.\n\nMit demselben Formular kannst du auch einen Fehler melden oder eine Verbesserung für ein Spiel vorschlagen.'),
    },
  },

  // Jeux terminés à 100 % (12/1 01:00 → 26/1 01:00, heure de Paris). Libellés du classement :
  // clés classement.termines, classement.parfaits, classement.total de public/i18n/site.
  {
    cle: '2027-01-jeux-a-100',
    cible: 'tous', action: 'classement', rappel: 3,
    debut: '2027-01-12T00:00:00Z', fin: '2027-01-26T00:00:00Z',
    textes: {
      fr: t('Termine tes jeux à 100 %',
        'Gagne toutes les étoiles d\'un jeu pour le finir à 100 % et grimpe dans le classement des jeux terminés.',
        'Un jeu est terminé quand tu as gagné tous ses niveaux, et terminé à 100 % quand tu as gagné toutes ses étoiles. Une coche verte sur sa jaquette montre les jeux que tu as déjà finis.\n\nDans le classement, choisis « Jeux terminés » ou « Jeux terminés à 100 % », pour la semaine, le mois ou au total.\n\nChaque jeu à étoiles a aussi son propre classement des étoiles, sur sa page.'),
      en: t('Complete your games 100%',
        'Win every star in a game to complete it 100% and climb the completed games leaderboard.',
        'A game is completed when you have won all its levels, and 100% completed when you have won all its stars. A green check mark on its cover shows the games you have already finished.\n\nOn the leaderboard, choose "Completed games" or "100% completed games", for this week, this month or all time.\n\nEvery game with stars also has its own star leaderboard, on its page.'),
      es: t('Termina tus juegos al 100 %',
        'Gana todas las estrellas de un juego para terminarlo al 100 % y sube en la clasificación de juegos terminados.',
        'Un juego está terminado cuando ganaste todos sus niveles, y terminado al 100 % cuando ganaste todas sus estrellas. Una marca verde en su portada muestra los juegos que ya terminaste.\n\nEn la clasificación, elige «Juegos terminados» o «Juegos terminados al 100 %», de esta semana, de este mes o en total.\n\nCada juego con estrellas también tiene su propia clasificación de estrellas, en su página.'),
      pt: t('Conclua seus jogos 100%',
        'Ganhe todas as estrelas de um jogo para concluí-lo 100% e suba no ranking de jogos concluídos.',
        'Um jogo está concluído quando você venceu todos os níveis, e concluído 100% quando ganhou todas as estrelas. Um sinal verde na capa mostra os jogos que você já terminou.\n\nNo ranking, escolha "Jogos concluídos" ou "Jogos concluídos 100%", desta semana, deste mês ou no total.\n\nCada jogo com estrelas também tem o seu próprio ranking de estrelas, na página dele.'),
      de: t('Schaff deine Spiele zu 100 %',
        'Hol dir alle Sterne eines Spiels, um es zu 100 % zu schaffen, und steig in der Rangliste der geschafften Spiele auf.',
        'Ein Spiel ist geschafft, wenn du alle seine Level gewonnen hast, und zu 100 % geschafft, wenn du alle seine Sterne hast. Ein grüner Haken auf dem Titelbild zeigt die Spiele, die du schon geschafft hast.\n\nWähle in der Rangliste „Geschaffte Spiele“ oder „Zu 100 % geschaffte Spiele“, für diese Woche, diesen Monat oder insgesamt.\n\nJedes Spiel mit Sternen hat außerdem seine eigene Sterne-Rangliste auf seiner Seite.'),
    },
  },
];
