/* La mini aventura de DragonCore («aventura»). Cada escena: texto y salidas [lo que se elige, a qué escena lleva].
   Una escena sin salidas es un final. Para alargarla, añade escenas aquí. */
import { t } from "./idioma.js";

export const ESCENAS = {
  inicio: { texto: t("Es de noche. Estás ante la entrada de la guarida. Dentro brilla algo dorado y se oye una respiración muy lenta.", "It's night. You stand at the mouth of the den. Something golden glows inside, and you hear very slow breathing."),
    salidas: [[t("Entrar de puntillas", "Tiptoe in"), "sala"], [t("Llamar a la puerta", "Knock"), "llamar"], [t("Buscar otra entrada", "Look for another way in"), "tunel"]] },
  llamar: { texto: t("«¿Quién va?», pregunta una voz enorme. Tiemblan hasta las piedras.", "“Who goes there?” asks an enormous voice. Even the stones tremble."),
    salidas: [[t("«Vengo a saludar»", "“I came to say hello”"), "amigo"], [t("«El del pan»", "“Bread delivery”"), "pan"]] },
  tunel: { texto: t("Encuentras un túnel estrecho. Un goblin con un saco te mira y se pone un dedo en los labios.", "You find a narrow tunnel. A goblin with a sack looks at you and puts a finger to his lips."),
    salidas: [[t("Seguir al goblin", "Follow the goblin"), "saco"], [t("Avisar al dragón", "Warn the dragon"), "amigo"]] },
  sala: { texto: t("Hay una montaña de monedas y, encima, un dragón azul dormido. Una moneda rueda hasta tus pies.", "There's a mountain of coins with a sleeping blue dragon on top. One coin rolls to your feet."),
    salidas: [[t("Guardarte la moneda", "Pocket the coin"), "atrapado"], [t("Devolverla a su sitio", "Put it back"), "amigo"], [t("Mirar detrás del tesoro", "Look behind the treasure"), "tunel"]] },
  saco: { texto: t("El saco estaba lleno de… calcetines. El goblin te regala uno. FINAL: Botín calentito.", "The sack was full of… socks. The goblin gives you one. ENDING: A cosy haul.") },
  pan: { texto: t("El dragón abre muy contento. Llevaba tres siglos esperando ese pan. Tú no llevas pan. FINAL: Corre.", "The dragon opens, delighted. He'd been waiting three centuries for that bread. You have no bread. ENDING: Run.") },
  atrapado: { texto: t("El dragón abre un ojo: «Las tengo contadas». Te toca ordenar el tesoro por tamaños. FINAL: Becario del tesoro.", "The dragon opens one eye: “I've counted them.” You get to sort the treasure by size. ENDING: Treasure intern.") },
  amigo: { texto: t("El dragón sonríe con todos los dientes y te hace un hueco junto al fuego. FINAL: Ya eres de la guarida.", "The dragon smiles with every one of his teeth and makes room for you by the fire. ENDING: You belong in the den.") },
};
