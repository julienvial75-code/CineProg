// Citations de films connus, reprises de l'app Oner (ex-Séquence-Plan) le 5 décembre 2026 et accordées aux décors de MatchCut.
// Une citation discrète sous le titre de la page, tirée au hasard à l'ouverture du site ; le titre du film reste caché
// jusqu'à ce qu'on touche la citation (petite devinette). Toucher à nouveau le cache.
// Le tirage suit le décor choisi : trois fois sur quatre une citation d'un film du décor (Thriller, Science-fiction,
// Western, Fantasy, Noël, Nouvel an, Lumière 1895 et les décors d'un jour), sinon un classique. Changer de décor tire une nouvelle citation dans le nouveau décor.
//
// POUR AJOUTER UNE CITATION : copier une ligne ci-dessous et changer le film, le texte et les décors.
// decors : un ou plusieurs de "thriller", "sf", "western", "fantasy", "noel", "nouvelan", "lumiere", "rois", "marmotte",
// "chandeleur", "valentin", "etoiles", "futur", "halloween" ; sans decors, la citation va dans tous les décors.
// Garder les guillemets droits " " autour de chaque texte et la virgule en fin de ligne.
export const CITATIONS = [
  // Thriller
  { film: "Fight Club", texte: "God Damn! We just had a near-life experience, fellas.", decors: ["thriller"] },
  { film: "Lost Highway", texte: "Where did you meet these fucking people?", decors: ["thriller"] },
  { film: "The Godfather", texte: "I'm gonna make him an offer he can't refuse.", decors: ["thriller"] },
  { film: "Taxi Driver", texte: "You talkin' to me?", decors: ["thriller"] },
  { film: "The Dark Knight", texte: "Why so serious?", decors: ["thriller"] },
  { film: "Die Hard", texte: "No fucking shit, lady! Does it sound like I'm ordering a pizza?", decors: ["thriller", "noel"] },
  { film: "Die Hard", texte: "Yippee-ki-yay, motherfucker.", decors: ["thriller", "noel"] },
  { film: "Die Hard", texte: "Welcome to the party, pal!", decors: ["thriller", "noel"] },
  { film: "Die Hard", texte: "Come out to the coast, we'll get together, have a few laughs.", decors: ["thriller", "noel"] },
  { film: "Die Hard", texte: "Now I have a machine gun. Ho ho ho.", decors: ["thriller", "noel"] },
  { film: "Die Hard", texte: "Nine million terrorists in the world and I gotta kill one with feet smaller than my sister.", decors: ["thriller", "noel"] },
  { film: "Se7en", texte: "What's in the box?!", decors: ["thriller"] },
  { film: "Se7en", texte: "Ernest Hemingway once wrote, 'The world is a fine place and worth fighting for.' I agree with the second part.", decors: ["thriller"] },
  { film: "Jackie Brown", texte: "AK-47. The very best there is. When you absolutely, positively got to kill every motherfucker in the room, accept no substitutes.", decors: ["thriller"] },
  { film: "The Big Lebowski", texte: "Yeah, well, you know, that's just, like, your opinion, man.", decors: ["thriller"] },
  { film: "The Big Lebowski", texte: "The Dude abides.", decors: ["thriller"] },
  { film: "The Big Lebowski", texte: "This aggression will not stand, man.", decors: ["thriller"] },
  { film: "Jaws", texte: "You're gonna need a bigger boat.", decors: ["thriller"] },
  { film: "The Shining", texte: "Here's Johnny!", decors: ["thriller", "halloween"] },
  { film: "Pulp Fiction", texte: "Zed's dead, baby. Zed's dead.", decors: ["thriller"] },
  { film: "Goodfellas", texte: "As far back as I can remember, I always wanted to be a gangster.", decors: ["thriller"] },
  { film: "Scarface", texte: "Say hello to my little friend!", decors: ["thriller"] },
  { film: "The Silence of the Lambs", texte: "A census taker once tried to test me. I ate his liver with some fava beans and a nice chianti.", decors: ["thriller"] },
  { film: "Dirty Harry", texte: "You've got to ask yourself one question: 'Do I feel lucky?' Well, do ya, punk?", decors: ["thriller"] },
  { film: "The Sixth Sense", texte: "I see dead people.", decors: ["thriller"] },
  { film: "The Usual Suspects", texte: "The greatest trick the Devil ever pulled was convincing the world he didn't exist.", decors: ["thriller"] },
  { film: "No Country for Old Men", texte: "What's the most you ever lost on a coin toss?", decors: ["thriller", "western"] },
  { film: "Psycho", texte: "A boy's best friend is his mother.", decors: ["thriller"] },
  { film: "The Godfather Part II", texte: "I know it was you, Fredo. You broke my heart. You broke my heart!", decors: ["thriller", "nouvelan"] },
  { film: "The Godfather", texte: "Leave the gun. Take the cannoli.", decors: ["thriller"] },
  { film: "Pulp Fiction", texte: "They call it a Royale with cheese.", decors: ["thriller"] },
  { film: "Reservoir Dogs", texte: "Are you gonna bark all day, little doggy, or are you gonna bite?", decors: ["thriller"] },
  { film: "Kill Bill: Vol. 1", texte: "Wiggle your big toe.", decors: ["thriller"] },
  { film: "Inglourious Basterds", texte: "That's a bingo!", decors: ["thriller"] },
  { film: "The Shining", texte: "All work and no play makes Jack a dull boy.", decors: ["thriller"] },
  { film: "Batman Begins", texte: "Why do we fall? So we can learn to pick ourselves up.", decors: ["thriller"] },
  { film: "The Dark Knight", texte: "You either die a hero, or you live long enough to see yourself become the villain.", decors: ["thriller"] },
  { film: "Fight Club", texte: "The first rule of Fight Club is: you do not talk about Fight Club.", decors: ["thriller"] },
  { film: "Fight Club", texte: "His name was Robert Paulson.", decors: ["thriller"] },
  { film: "Heat", texte: "Don't let yourself get attached to anything you are not willing to walk out on in 30 seconds flat if you feel the heat around the corner.", decors: ["thriller"] },
  { film: "No Country for Old Men", texte: "If the rule you followed brought you to this, of what use was the rule?", decors: ["thriller", "western"] },
  { film: "Taken", texte: "I will look for you, I will find you, and I will kill you.", decors: ["thriller"] },
  { film: "Poltergeist", texte: "They're here.", decors: ["thriller", "halloween"] },
  { film: "The Silence of the Lambs", texte: "It rubs the lotion on its skin or else it gets the hose again.", decors: ["thriller"] },
  { film: "Psycho", texte: "We all go a little mad sometimes.", decors: ["thriller", "halloween"] },
  { film: "Chinatown", texte: "Forget it, Jake. It's Chinatown.", decors: ["thriller"] },
  { film: "Jaws", texte: "Smile, you son of a bitch!", decors: ["thriller"] },
  { film: "Léon: The Professional", texte: "No women, no kids.", decors: ["thriller"] },
  // Science-fiction
  { film: "Mad Max: Fury Road", texte: "As the world fell, each of us in our own way was broken. It was hard to tell who was more crazy. Me? Or Everyone Else?", decors: ["sf"] },
  { film: "Children of Men", texte: "Everything is a mythical, cosmic battle between faith and chance", decors: ["sf"] },
  { film: "Star Wars: Episode V – The Empire Strikes Back", texte: "No, I am your father.", decors: ["sf", "etoiles"] },
  { film: "Star Wars", texte: "May the Force be with you.", decors: ["sf", "etoiles"] },
  { film: "The Terminator", texte: "I'll be back.", decors: ["sf"] },
  { film: "E.T. the Extra-Terrestrial", texte: "E.T. phone home.", decors: ["sf"] },
  { film: "The Hunger Games", texte: "Happy Hunger Games! And may the odds be ever in your favor.", decors: ["sf"] },
  { film: "The Matrix", texte: "Dodge this.", decors: ["sf"] },
  { film: "The Matrix", texte: "There is no spoon.", decors: ["sf"] },
  { film: "The Matrix", texte: "I know kung fu.", decors: ["sf"] },
  { film: "Jurassic Park", texte: "Life, uh, finds a way.", decors: ["sf"] },
  { film: "Jurassic Park", texte: "Clever girl.", decors: ["sf"] },
  { film: "Jurassic Park", texte: "Welcome to Jurassic Park.", decors: ["sf"] },
  { film: "Furiosa: A Mad Max Saga", texte: "Where are you going, so full of hope? There is no hope!", decors: ["sf"] },
  { film: "Furiosa: A Mad Max Saga", texte: "I am the Praetorian Furiosa!", decors: ["sf"] },
  { film: "Back to the Future", texte: "Roads? Where we're going, we don't need roads.", decors: ["sf", "futur"] },
  { film: "Back to the Future", texte: "Great Scott!", decors: ["sf", "futur"] },
  { film: "Dark City", texte: "Sleep now.", decors: ["sf"] },
  { film: "Dark City", texte: "You can't fake memories, John.", decors: ["sf"] },
  { film: "A.I. Artificial Intelligence", texte: "I'm sorry I didn't tell you about the world.", decors: ["sf"] },
  { film: "A.I. Artificial Intelligence", texte: "Please, please make me a real boy.", decors: ["sf"] },
  { film: "WALL-E", texte: "Directive?", decors: ["sf"] },
  { film: "WALL-E", texte: "Eee-vah!", decors: ["sf"] },
  { film: "WALL-E", texte: "I don't want to survive. I want to live!", decors: ["sf"] },
  { film: "Inception", texte: "You mustn't be afraid to dream a little bigger, darling.", decors: ["sf"] },
  { film: "Inception", texte: "An idea is like a virus.", decors: ["sf"] },
  { film: "Looper", texte: "Time travel has not yet been invented. But thirty years from now, it will have been.", decors: ["sf"] },
  { film: "Looper", texte: "I don't want to talk about time travel because if we start talking about it then we're going to be here all day talking about it, making diagrams with straws.", decors: ["sf"] },
  { film: "Interstellar", texte: "We used to look up at the sky and wonder at our place in the stars. Now we just look down, and worry about our place in the dirt.", decors: ["sf"] },
  { film: "Interstellar", texte: "Do not go gentle into that good night.", decors: ["sf"] },
  { film: "2001: A Space Odyssey", texte: "I'm sorry, Dave. I'm afraid I can't do that.", decors: ["sf"] },
  { film: "Blade Runner", texte: "All those moments will be lost in time, like tears in rain. Time to die.", decors: ["sf"] },
  { film: "Aliens", texte: "Game over, man! Game over!", decors: ["sf"] },
  { film: "Apollo 13", texte: "Houston, we have a problem.", decors: ["sf"] },
  { film: "Planet of the Apes", texte: "Take your stinking paws off me, you damned dirty ape!", decors: ["sf"] },
  { film: "Star Wars", texte: "Help me, Obi-Wan Kenobi. You're my only hope.", decors: ["sf", "etoiles"] },
  { film: "Star Wars: Episode V – The Empire Strikes Back", texte: "Do. Or do not. There is no try.", decors: ["sf", "etoiles"] },
  { film: "Star Wars: Episode VI – Return of the Jedi", texte: "It's a trap!", decors: ["sf", "etoiles"] },
  { film: "Terminator 2: Judgment Day", texte: "Hasta la vista, baby.", decors: ["sf"] },
  { film: "The Terminator", texte: "Come with me if you want to live.", decors: ["sf"] },
  { film: "Predator", texte: "Get to the chopper!", decors: ["sf"] },
  { film: "Predator", texte: "If it bleeds, we can kill it.", decors: ["sf"] },
  { film: "Total Recall", texte: "Consider that a divorce.", decors: ["sf"] },
  { film: "RoboCop", texte: "Dead or alive, you're coming with me.", decors: ["sf"] },
  { film: "They Live", texte: "I have come here to chew bubblegum and kick ass... and I'm all out of bubblegum.", decors: ["sf"] },
  { film: "Back to the Future", texte: "If my calculations are correct, when this baby hits 88 miles per hour, you're gonna see some serious shit.", decors: ["sf", "futur"] },
  { film: "Iron Man", texte: "I am Iron Man.", decors: ["sf"] },
  { film: "The Matrix", texte: "Welcome to the real world.", decors: ["sf"] },
  { film: "The Matrix", texte: "You take the blue pill, the story ends. You take the red pill, you stay in Wonderland, and I show you how deep the rabbit hole goes.", decors: ["sf"] },
  { film: "Jurassic Park", texte: "Hold on to your butts.", decors: ["sf"] },
  { film: "Independence Day", texte: "Welcome to Earth!", decors: ["sf"] },
  { film: "Aliens", texte: "Get away from her, you bitch!", decors: ["sf"] },
  { film: "Blade Runner", texte: "I've seen things you people wouldn't believe.", decors: ["sf"] },
  { film: "2001: A Space Odyssey", texte: "Open the pod bay doors, HAL.", decors: ["sf"] },
  { film: "Mad Max: Fury Road", texte: "Oh, what a day... what a lovely day!", decors: ["sf"] },
  { film: "Mad Max: Fury Road", texte: "Witness me!", decors: ["sf"] },
  // Western
  { film: "The Revenant", texte: "I ain't afraid to die anymore. I done it already.", decors: ["western"] },
  { film: "The Revenant", texte: "As long as you can still grab a breath, you fight.", decors: ["western"] },
  { film: "Django Unchained", texte: "The D is silent.", decors: ["western"] },
  { film: "There Will Be Blood", texte: "I drink your milkshake!", decors: ["western"] },
  { film: "The Good, the Bad and the Ugly", texte: "You see, in this world there's two kinds of people, my friend: those with loaded guns, and those who dig. You dig.", decors: ["western"] },
  { film: "Unforgiven", texte: "Deserve's got nothing to do with it.", decors: ["western"] },
  { film: "Tombstone", texte: "I'm your huckleberry.", decors: ["western"] },
  { film: "The Good, the Bad and the Ugly", texte: "When you have to shoot, shoot. Don't talk.", decors: ["western"] },
  { film: "Unforgiven", texte: "It's a hell of a thing, killing a man. Take away all he's got and all he's ever gonna have.", decors: ["western"] },
  { film: "Tombstone", texte: "You tell 'em I'm coming... and hell's coming with me!", decors: ["western"] },
  { film: "The Treasure of the Sierra Madre", texte: "Badges? We ain't got no badges. We don't need no badges! I don't have to show you any stinkin' badges!", decors: ["western"] },
  { film: "True Grit", texte: "Fill your hand, you son of a bitch!", decors: ["western"] },
  { film: "Shane", texte: "Shane! Come back!", decors: ["western"] },
  { film: "The Searchers", texte: "That'll be the day.", decors: ["western"] },
  { film: "Once Upon a Time in the West", texte: "Looks like we're shy one horse.", decors: ["western"] },
  { film: "Butch Cassidy and the Sundance Kid", texte: "Who are those guys?", decors: ["western"] },
  { film: "Blazing Saddles", texte: "Mongo only pawn in game of life.", decors: ["western"] },
  { film: "The Magnificent Seven", texte: "We deal in lead, friend.", decors: ["western"] },
  { film: "No Country for Old Men", texte: "Call it, friendo.", decors: ["western", "thriller"] },
  // Fantasy
  { film: "The Lord of the Rings: The Fellowship of the Ring", texte: "You shall not pass!", decors: ["fantasy"] },
  { film: "Indiana Jones: Raiders of the Lost Ark", texte: "Snakes. Why'd it have to be snakes?", decors: ["fantasy"] },
  { film: "Indiana Jones: Raiders of the Lost Ark", texte: "It's not the years, honey, it's the mileage.", decors: ["fantasy"] },
  { film: "Indiana Jones and the Last Crusade", texte: "It belongs in a museum!", decors: ["fantasy"] },
  { film: "The Lord of the Rings: The Fellowship of the Ring", texte: "One does not simply walk into Mordor.", decors: ["fantasy"] },
  { film: "The Lord of the Rings: The Fellowship of the Ring", texte: "Fly, you fools!", decors: ["fantasy"] },
  { film: "The Lord of the Rings: The Two Towers", texte: "My precious.", decors: ["fantasy"] },
  { film: "The Lord of the Rings: The Two Towers", texte: "There's some good in this world, Mr. Frodo, and it's worth fighting for.", decors: ["fantasy"] },
  { film: "The Lord of the Rings: The Return of the King", texte: "For Frodo.", decors: ["fantasy"] },
  { film: "The Lord of the Rings: The Return of the King", texte: "I am no man!", decors: ["fantasy"] },
  { film: "The Lord of the Rings: The Return of the King", texte: "My friends, you bow to no one.", decors: ["fantasy", "rois"] },
  { film: "The Wizard of Oz", texte: "Toto, I've a feeling we're not in Kansas anymore.", decors: ["fantasy"] },
  { film: "Gladiator", texte: "Are you not entertained?", decors: ["fantasy"] },
  { film: "The Princess Bride", texte: "Hello. My name is Inigo Montoya. You killed my father. Prepare to die.", decors: ["fantasy"] },
  { film: "The Wizard of Oz", texte: "There's no place like home.", decors: ["fantasy"] },
  { film: "Ghostbusters", texte: "Don't cross the streams.", decors: ["fantasy"] },
  { film: "Monty Python and the Holy Grail", texte: "'Tis but a scratch.", decors: ["fantasy"] },
  { film: "Monty Python and the Holy Grail", texte: "We are the knights who say... Ni!", decors: ["fantasy"] },
  { film: "Shrek", texte: "Ogres are like onions.", decors: ["fantasy"] },
  { film: "The Lion King", texte: "Remember who you are.", decors: ["fantasy", "rois"] },
  { film: "Harry Potter and the Philosopher's Stone", texte: "You're a wizard, Harry.", decors: ["fantasy"] },
  { film: "Harry Potter and the Prisoner of Azkaban", texte: "I solemnly swear that I am up to no good.", decors: ["fantasy"] },
  { film: "Pirates of the Caribbean: The Curse of the Black Pearl", texte: "This is the day you will always remember as the day you almost caught Captain Jack Sparrow.", decors: ["fantasy"] },
  { film: "300", texte: "This is Sparta!", decors: ["fantasy"] },
  { film: "Braveheart", texte: "They may take our lives, but they'll never take our freedom!", decors: ["fantasy"] },
  { film: "Gladiator", texte: "What we do in life echoes in eternity.", decors: ["fantasy"] },
  { film: "The Princess Bride", texte: "Inconceivable!", decors: ["fantasy"] },
  { film: "The Princess Bride", texte: "As you wish.", decors: ["fantasy"] },
  { film: "Highlander", texte: "There can be only one.", decors: ["fantasy"] },
  { film: "Labyrinth", texte: "You have no power over me.", decors: ["fantasy"] },
  { film: "Pirates of the Caribbean: The Curse of the Black Pearl", texte: "Why is the rum gone?", decors: ["fantasy"] },
  { film: "Conan the Barbarian", texte: "To crush your enemies, see them driven before you, and to hear the lamentation of their women.", decors: ["fantasy"] },
  { film: "Harry Potter and the Philosopher's Stone", texte: "It does not do to dwell on dreams and forget to live.", decors: ["fantasy"] },
  // Noël
  { film: "Home Alone", texte: "Keep the change, ya filthy animal.", decors: ["noel"] },
  { film: "It's a Wonderful Life", texte: "Every time a bell rings, an angel gets his wings.", decors: ["noel"] },
  { film: "Elf", texte: "The best way to spread Christmas cheer is singing loud for all to hear.", decors: ["noel"] },
  { film: "Elf", texte: "Son of a nutcracker!", decors: ["noel"] },
  { film: "Gremlins", texte: "Never, never feed him after midnight.", decors: ["noel"] },
  { film: "A Christmas Story", texte: "You'll shoot your eye out.", decors: ["noel"] },
  { film: "National Lampoon's Christmas Vacation", texte: "Shitter was full!", decors: ["noel"] },
  { film: "The Nightmare Before Christmas", texte: "What's this? What's this?", decors: ["noel", "fantasy"] },
  { film: "Love Actually", texte: "To me, you are perfect.", decors: ["noel"] },
  { film: "Miracle on 34th Street", texte: "Christmas isn't just a day, it's a frame of mind.", decors: ["noel"] },
  { film: "How the Grinch Stole Christmas", texte: "Maybe Christmas, the Grinch thought, doesn't come from a store.", decors: ["noel"] },
  { film: "Die Hard 2", texte: "How can the same shit happen to the same guy twice?", decors: ["noel", "thriller"] },
  // Nouvel an (du 1er au 7 janvier seulement) : films dont une scène se passe le soir du réveillon
  { film: "When Harry Met Sally...", texte: "When you realize you want to spend the rest of your life with somebody, you want the rest of your life to start as soon as possible.", decors: ["nouvelan"] },
  { film: "The Apartment", texte: "Shut up and deal.", decors: ["nouvelan"] },
  { film: "Bridget Jones's Diary", texte: "I like you very much. Just as you are.", decors: ["nouvelan"] },
  { film: "About Time", texte: "We're all traveling through time together, every day of our lives.", decors: ["nouvelan"] },
  { film: "The Hudsucker Proxy", texte: "You know, for kids!", decors: ["nouvelan"] },
  { film: "Trading Places", texte: "Looking good, Billy Ray! Feeling good, Louis!", decors: ["nouvelan"] },
  { film: "Phantom Thread", texte: "Kiss me, my girl, before I'm sick.", decors: ["nouvelan"] },
  { film: "Strange Days", texte: "The issue's not whether you're paranoid, the issue is whether you're paranoid enough.", decors: ["nouvelan"] },
  // Lumière 1895 (le 28 décembre seulement, anniversaire du cinéma) : des films qui parlent du cinéma, de ses débuts, de ses salles
  { film: "Sunset Boulevard", texte: "We didn't need dialogue. We had faces!", decors: ["lumiere"] },
  { film: "Hugo", texte: "Come and dream with me.", decors: ["lumiere"] },
  { film: "Hugo", texte: "Happy endings only happen in the movies.", decors: ["lumiere"] },
  { film: "The Jazz Singer", texte: "Wait a minute, wait a minute, you ain't heard nothin' yet!", decors: ["lumiere"] },
  { film: "Singin' in the Rain", texte: "Dignity. Always dignity.", decors: ["lumiere"] },
  { film: "Cinema Paradiso", texte: "Life isn't like in the movies. Life... is much harder.", decors: ["lumiere"] },
  { film: "The Purple Rose of Cairo", texte: "I just met a wonderful new man. He's fictional, but you can't have everything.", decors: ["lumiere"] },
  { film: "Sullivan's Travels", texte: "There's a lot to be said for making people laugh. Did you know that's all some people have?", decors: ["lumiere"] },
  { film: "Ed Wood", texte: "Visions are worth fighting for. Why spend your life making someone else's dreams?", decors: ["lumiere"] },
  { film: "The Artist", texte: "With pleasure!", decors: ["lumiere"] },
  { film: "Day for Night", texte: "Films are more harmonious than life. There are no traffic jams in films, no dead time.", decors: ["lumiere"] },
  // Galette des rois (6 janvier) : des rois, des reines et des couronnes
  { film: "The Lion King", texte: "Everything the light touches is our kingdom.", decors: ["rois"] },
  { film: "The King's Speech", texte: "Because I have a voice!", decors: ["rois"] },
  { film: "Monty Python and the Holy Grail", texte: "Strange women lying in ponds distributing swords is no basis for a system of government.", decors: ["rois", "fantasy"] },
  { film: "History of the World: Part I", texte: "It's good to be the king.", decors: ["rois"] },
  { film: "Les Visiteurs", texte: "Que trépasse si je faiblis !", decors: ["rois"] },
  { film: "Shrek", texte: "Some of you may die, but it is a sacrifice I am willing to make.", decors: ["rois"] },
  { film: "Coming to America", texte: "The royal penis is clean, Your Highness.", decors: ["rois"] },
  { film: "Black Panther", texte: "Wakanda forever!", decors: ["rois"] },
  { film: "The Princess Bride", texte: "Life is pain, Highness. Anyone who says differently is selling something.", decors: ["rois"] },
  { film: "Astérix & Obélix : Mission Cléopâtre", texte: "C'est une bonne situation, ça, scribe ?", decors: ["rois"] },
  // Jour de la marmotte (du 2 au 4 février) : Un jour sans fin, et d'autres journées qui recommencent
  { film: "Groundhog Day", texte: "Okay, campers, rise and shine, and don't forget your booties 'cause it's cold out there today!", decors: ["marmotte"] },
  { film: "Groundhog Day", texte: "What would you do if you were stuck in one place, and every day was exactly the same, and nothing that you did mattered?", decors: ["marmotte"] },
  { film: "Groundhog Day", texte: "I'm a god. I'm not the God... I don't think.", decors: ["marmotte"] },
  { film: "Groundhog Day", texte: "Don't drive angry! Don't drive angry!", decors: ["marmotte"] },
  { film: "Groundhog Day", texte: "This is one time where television really fails to capture the true excitement of a large squirrel predicting the weather.", decors: ["marmotte"] },
  { film: "Groundhog Day", texte: "Phil? Phil Connors? I thought that was you!", decors: ["marmotte"] },
  { film: "Groundhog Day", texte: "Ned... Ryerson!", decors: ["marmotte"] },
  { film: "Groundhog Day", texte: "Do you ever have déjà vu, Mrs. Lancaster? — I don't think so, but I could check with the kitchen.", decors: ["marmotte"] },
  { film: "Edge of Tomorrow", texte: "Come find me when you wake up.", decors: ["marmotte"] },
  { film: "Source Code", texte: "Everything's going to be okay.", decors: ["marmotte"] },
  // Chandeleur (1er février) : à table !
  { film: "Ratatouille", texte: "If you are what you eat, then I only want to eat the good stuff.", decors: ["chandeleur"] },
  { film: "Le Fabuleux Destin d'Amélie Poulain", texte: "Les temps sont durs pour les rêveurs.", decors: ["chandeleur"] },
  { film: "Julie & Julia", texte: "Bon appétit!", decors: ["chandeleur"] },
  { film: "Babette's Feast", texte: "An artist is never poor.", decors: ["chandeleur"] },
  { film: "Les Tontons flingueurs", texte: "Les cons, ça ose tout. C'est même à ça qu'on les reconnaît.", decors: ["chandeleur"] },
  { film: "Le Dîner de cons", texte: "Il s'appelle Juste Leblanc.", decors: ["chandeleur"] },
  { film: "Hook", texte: "Bangarang!", decors: ["chandeleur"] },
  { film: "Willy Wonka & the Chocolate Factory", texte: "We are the music makers, and we are the dreamers of dreams.", decors: ["chandeleur"] },
  { film: "Mary Poppins", texte: "A spoonful of sugar helps the medicine go down.", decors: ["chandeleur"] },
  { film: "Willy Wonka & the Chocolate Factory", texte: "Strike that. Reverse it.", decors: ["chandeleur"] },
  // Saint-Valentin (14 février) : l'amour au cinéma
  { film: "Casablanca", texte: "We'll always have Paris.", decors: ["valentin"] },
  { film: "Notting Hill", texte: "I'm also just a girl, standing in front of a boy, asking him to love her.", decors: ["valentin"] },
  { film: "The Notebook", texte: "If you're a bird, I'm a bird.", decors: ["valentin"] },
  { film: "Ghost", texte: "Ditto.", decors: ["valentin"] },
  { film: "Moulin Rouge!", texte: "The greatest thing you'll ever learn is just to love and be loved in return.", decors: ["valentin"] },
  { film: "Love Story", texte: "Love means never having to say you're sorry.", decors: ["valentin"] },
  { film: "Les Enfants du paradis", texte: "Paris est tout petit pour ceux qui s'aiment comme nous d'un aussi grand amour.", decors: ["valentin"] },
  { film: "Pretty Woman", texte: "So what happened after he climbed up the tower and rescued her? — She rescues him right back.", decors: ["valentin"] },
  { film: "Sleepless in Seattle", texte: "It was like... magic.", decors: ["valentin"] },
  { film: "Breakfast at Tiffany's", texte: "People do fall in love. People do belong to each other.", decors: ["valentin"] },
  // May the 4th (4 mai) : Star Wars
  { film: "Star Wars", texte: "I find your lack of faith disturbing.", decors: ["etoiles"] },
  { film: "Star Wars", texte: "I've got a bad feeling about this.", decors: ["etoiles"] },
  { film: "Star Wars", texte: "These aren't the droids you're looking for.", decors: ["etoiles"] },
  { film: "Star Wars: Episode V – The Empire Strikes Back", texte: "Never tell me the odds!", decors: ["etoiles"] },
  { film: "Star Wars: Episode V – The Empire Strikes Back", texte: "I love you. — I know.", decors: ["etoiles"] },
  { film: "Star Wars: Episode I – The Phantom Menace", texte: "Fear is the path to the dark side.", decors: ["etoiles"] },
  { film: "Rogue One", texte: "Rebellions are built on hope.", decors: ["etoiles"] },
  // Retour vers le futur (21 octobre) : le jour où Marty arrive en 2015
  { film: "Back to the Future", texte: "1.21 gigawatts? 1.21 gigawatts! Great Scott!", decors: ["futur"] },
  { film: "Back to the Future", texte: "If you put your mind to it, you can accomplish anything.", decors: ["futur"] },
  { film: "Back to the Future", texte: "Why are things so heavy in the future? Is there a problem with the Earth's gravitational pull?", decors: ["futur"] },
  { film: "Back to the Future", texte: "Hello? Hello? Anybody home? Think, McFly. Think!", decors: ["futur"] },
  { film: "Back to the Future", texte: "Why don't you make like a tree and get outta here?", decors: ["futur"] },
  { film: "Back to the Future Part II", texte: "The justice system works swiftly in the future now that they've abolished all lawyers.", decors: ["futur"] },
  { film: "Back to the Future Part II", texte: "Nobody calls me chicken.", decors: ["futur"] },
  { film: "Back to the Future Part III", texte: "Your future is whatever you make it, so make it a good one.", decors: ["futur"] },
  // Halloween (31 octobre) : on a peur
  { film: "Scream", texte: "Do you like scary movies?", decors: ["halloween"] },
  { film: "Frankenstein", texte: "It's alive! It's alive!", decors: ["halloween"] },
  { film: "A Nightmare on Elm Street", texte: "Whatever you do, don't fall asleep.", decors: ["halloween"] },
  { film: "The Fly", texte: "Be afraid. Be very afraid.", decors: ["halloween"] },
  { film: "It", texte: "We all float down here.", decors: ["halloween"] },
  { film: "Halloween", texte: "It's Halloween, everyone's entitled to one good scare.", decors: ["halloween"] },
  { film: "Beetlejuice", texte: "Beetlejuice, Beetlejuice, Beetlejuice!", decors: ["halloween"] },
  { film: "Hocus Pocus", texte: "Amok, amok, amok!", decors: ["halloween"] },
  { film: "Dracula", texte: "I never drink... wine.", decors: ["halloween"] },
  // Classiques : dans tous les décors
  { film: "Casablanca", texte: "Louis, I think this is the beginning of a beautiful friendship." },
  { film: "Forrest Gump", texte: "My mom always said life was like a box of chocolates. You never know what you're gonna get." },
  { film: "Titanic", texte: "I'm the king of the world!" },
  { film: "Mean Girls", texte: "On Wednesdays we wear pink." },
  { film: "Apocalypse Now", texte: "I love the smell of napalm in the morning." },
  { film: "Apocalypse Now", texte: "The horror... the horror..." },
  { film: "1917", texte: "Down to Gehenna, or up to the Throne, He travels the fastest who travels alone." },
  { film: "1917", texte: "There is only one way this war ends. Last man standing." },
  { film: "Saving Private Ryan", texte: "Earn this." },
  { film: "Saving Private Ryan", texte: "FUBAR." },
  { film: "Gone with the Wind", texte: "Frankly, my dear, I don't give a damn." },
  { film: "Citizen Kane", texte: "Rosebud." },
  { film: "Sunset Boulevard", texte: "All right, Mr. DeMille, I'm ready for my close-up.", decors: ["lumiere"] },
  { film: "Some Like It Hot", texte: "Well, nobody's perfect." },
  { film: "The Shawshank Redemption", texte: "Get busy living, or get busy dying." },
  { film: "A Few Good Men", texte: "You can't handle the truth!" },
  { film: "Dr. Strangelove", texte: "Gentlemen, you can't fight in here! This is the War Room!" },
  { film: "Network", texte: "I'm as mad as hell, and I'm not going to take this anymore!" },
  { film: "Toy Story", texte: "To infinity and beyond!" },
  { film: "Field of Dreams", texte: "If you build it, he will come." },
  { film: "Cool Hand Luke", texte: "What we've got here is failure to communicate." },
  { film: "Casablanca", texte: "Here's looking at you, kid." },
  { film: "Casablanca", texte: "Of all the gin joints in all the towns in all the world, she walks into mine." },
  { film: "Casablanca", texte: "Round up the usual suspects." },
  { film: "Gone with the Wind", texte: "After all, tomorrow is another day!" },
  { film: "Full Metal Jacket", texte: "What is your major malfunction, numbnuts?" },
  { film: "On the Waterfront", texte: "I coulda been a contender." },
  { film: "Rocky Balboa", texte: "It ain't about how hard you hit. It's about how hard you can get hit and keep moving forward." },
  { film: "The Graduate", texte: "Mrs. Robinson, you're trying to seduce me. Aren't you?" },
  { film: "When Harry Met Sally...", texte: "I'll have what she's having.", decors: ["nouvelan"] },
  { film: "Dirty Dancing", texte: "Nobody puts Baby in a corner." },
  { film: "Ferris Bueller's Day Off", texte: "Life moves pretty fast. If you don't stop and look around once in a while, you could miss it." },
  { film: "Groundhog Day", texte: "What if there is no tomorrow? There wasn't one today." },
  { film: "Anchorman: The Legend of Ron Burgundy", texte: "I'm kind of a big deal." },
  { film: "Zoolander", texte: "What is this? A center for ants?!" },
  { film: "Toy Story", texte: "You are a sad, strange little man, and you have my pity." },
  { film: "Finding Nemo", texte: "Just keep swimming." },
  { film: "Ratatouille", texte: "Anyone can cook." },
  { film: "Up", texte: "Squirrel!" },
  { film: "The Incredibles", texte: "No capes!" },
  { film: "Spider-Man", texte: "With great power comes great responsibility." },
  { film: "Trainspotting", texte: "Choose life." },
  { film: "Wall Street", texte: "Greed, for lack of a better word, is good." },
  { film: "The Wolf of Wall Street", texte: "Sell me this pen." },
  { film: "Glengarry Glen Ross", texte: "Coffee's for closers only." },
  { film: "Jerry Maguire", texte: "Show me the money!" },
  { film: "Jerry Maguire", texte: "You had me at hello." },
  { film: "Top Gun", texte: "I feel the need... the need for speed!" },
  { film: "Titanic", texte: "I'll never let go, Jack." },
  { film: "Cast Away", texte: "Wilson!" },
  { film: "Forrest Gump", texte: "Run, Forrest, run!" },
  { film: "Good Will Hunting", texte: "It's not your fault." },
  { film: "Dead Poets Society", texte: "Carpe diem. Seize the day, boys. Make your lives extraordinary." },
  { film: "The Social Network", texte: "A million dollars isn't cool. You know what's cool? A billion dollars." },
  { film: "Whiplash", texte: "Not quite my tempo." },
  { film: "Lawrence of Arabia", texte: "The trick, William Potter, is not minding that it hurts." },
  { film: "The Truman Show", texte: "Good morning, and in case I don't see ya, good afternoon, good evening, and good night!" },
  { film: "A League of Their Own", texte: "There's no crying in baseball!" },
  { film: "Sunset Boulevard", texte: "I am big. It's the pictures that got small.", decors: ["lumiere"] },
  { film: "All About Eve", texte: "Fasten your seatbelts. It's going to be a bumpy night." },
  { film: "The Shawshank Redemption", texte: "Hope is a good thing, maybe the best of things, and no good thing ever dies." },
];

export const PART_DU_DECOR = 0.75;   // trois tirages sur quatre dans le décor, le reste parmi les classiques

const valide = (c) => c && typeof c.texte === "string" && c.texte.trim() && typeof c.film === "string" && c.film.trim();

// une citation au hasard pour le décor donné (hasard remplaçable pour les tests) ; « sauf » évite de retomber sur la même
export function tirerCitation(decor, { liste = CITATIONS, hasard = Math.random, sauf = null } = {}) {
  const bonnes = liste.filter(c => valide(c) && c !== sauf);
  const duDecor = bonnes.filter(c => Array.isArray(c.decors) && c.decors.includes(decor));
  const classiques = bonnes.filter(c => !Array.isArray(c.decors) || !c.decors.length);
  const tirer = (l) => l[Math.min(l.length - 1, Math.floor(hasard() * l.length))];
  if (duDecor.length && classiques.length) return hasard() < PART_DU_DECOR ? tirer(duDecor) : tirer(classiques);
  const reste = duDecor.length ? duDecor : classiques.length ? classiques : bonnes;
  return reste.length ? tirer(reste) : null;
}

let bouton = null, actuelle = null;

function remplir(c) {
  actuelle = c;
  bouton.replaceChildren();
  const q = document.createElement("q");
  q.textContent = c.texte;
  const film = document.createElement("span");
  film.className = "citation-film";
  film.textContent = c.film;
  bouton.append(q, film);
  bouton.setAttribute("aria-expanded", "false");
  bouton.title = "Toucher pour voir le film";
}

// Pose la citation sous le titre de la page affichée (le même bouton passe d'une page à l'autre, la citation reste).
export function poserCitation() {
  const titre = document.querySelector("main > section:not([hidden]) h1");
  if (!titre) return;
  if (!bouton) {
    bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "citation";
    bouton.addEventListener("click", () => {
      const ouvert = bouton.getAttribute("aria-expanded") !== "true";
      bouton.setAttribute("aria-expanded", String(ouvert));
      bouton.title = ouvert ? "" : "Toucher pour voir le film";
    });
    const c = tirerCitation(document.body.dataset.genre);
    if (!c) { bouton = null; return; }
    remplir(c);
    // changement de décor : nouvelle citation tirée dans le nouveau décor
    new MutationObserver(() => {
      const n = tirerCitation(document.body.dataset.genre, { sauf: actuelle });
      if (n) remplir(n);
    }).observe(document.body, { attributes: true, attributeFilter: ["data-genre"] });
  }
  if (bouton.previousElementSibling !== titre) titre.after(bouton);
}
