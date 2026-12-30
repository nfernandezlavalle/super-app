// Reglas genéricas para ordenar líneas de boletas chilenas abreviadas: [patrón, producto, factor]
(function (root) {
  const R = [
    [/ARANDANO.*(MINUTO|CONG|FDM|400)/, 'arandanos-cong'], [/ARANDANO.*125/, 'arandanos', .5], [/ARANDANO/, 'arandanos'], [/FRAMBU/, 'frambuesas'], [/FRUTILLA/, 'frutillas'],
    [/^NEC(TARIN)?\b/, 'nectarines'], [/NECTAR|^JUGO/, 'jugo'], [/PLATANO/, 'platano'], [/^MANZ/, 'manzana'], [/MANDARIN/, 'mandarina', 'k'], [/PALTA/, 'palta', 'k'], [/KIWI/, 'kiwi', 'k'], [/LIMON/, 'limon', 'k'],
    [/^(PURE|SALSA).*TOMATE|PASSATA|TOMATE TRIT/, 'passata'], [/TOMATE.*(CHERRY|COCK?T)/, 'tomate-cherry', 'c'], [/^TOMATE/, 'tomate', 'k'],
    [/BETARRAGA/, 'betarraga'], [/ZAPALLO ITAL/, 'zapallo-ital'], [/ZAPALLO/, 'zapallo'], [/CAMOTE/, 'camote', 'k'], [/^PAPAS?\b.*(FR|LAYS|MARCO|SNACK)|^LAYS/, 'papas-fritas'], [/^PAPA/, 'papa', 'k'], [/ZANAHORIA/, 'zanahoria'], [/CEBOLLIN/, 'cebollin'], [/CEBOLLA/, 'cebolla'],
    [/MIX PIMENT|ESPINACA|CHOCLO|ARVEJA|VERDURAS? CONG/, 'verduras-cong'], [/^PIM(ENT|IENT)?/, 'pimenton'], [/LECHUGA|ROMANITA/, 'lechuga'], [/^RUC.*\b(50|120)\b/, 'rucula', .5], [/^RUC/, 'rucula'],
    [/^HUEVO/, 'huevos', 'n'], [/^YOG/, 'yogur'], [/COCO/, 'coco-bebida'], [/HARINA.*AVENA|^AVENA/, 'harina-avena'], [/^BEB.*(AVEN|AV\b)/, 'avena-bebida'], [/^LECHE/, 'leche'], [/^MANTEQUILLA.*125/, 'mantequilla', .5], [/^MANTEQUILLA/, 'mantequilla'], [/^CREMA LECHE/, 'crema'],
    [/PARM|REGG|GRANA/, 'parmesano'], [/QUESO (RALL|GRANUL)/, 'queso-rallado'], [/BRIE|CAMEMB|TABLA QUESO|^MOZ/, 'quesos'], [/^Q(UESO)?\b/, 'queso-lam', 's'], [/SALAM|JAMON/, 'salame', 's'],
    [/PECHUGA|^PCH/, 'pechuga'], [/^TRUT|^TT /, 'trutro'], [/SALMO?N?\b|TRUCHA|MERLUZA|REINETA/, 'pescado', 'p'], [/CAMARON/, 'camarones'], [/PAVO/, 'pavo'], [/CERDO/, 'cerdo'], [/CHORIZO|LONGANIZA/, 'chorizo'], [/CARNE MOLIDA/, 'vacuno', .5], [/ENTRANA|LOMO V|LOMO L|GANSO|POSTA|ASIENTO|MILANESA|VACUNO/, 'vacuno', 'k'],
    [/GRANOLA/, 'granola'], [/FIDEOS? ARROZ/, 'fideos-arroz'], [/^PASTA|FUSILLI|ESPIRAL|FIDEO|SPAGH/, 'pasta'], [/^ARROZ/, 'arroz'], [/^HARINA/, 'harina'], [/LEVADURA/, 'levadura'], [/ACEITE.*(SPR|AIR FR)/, 'aceite-spray'], [/ACEITE.*(OLI|VIRGEN)/, 'aceite-oliva'],
    [/^SAL\b(?!.*SOD)/, 'sal'], [/^CALDO/, 'caldo'], [/^AJO/, 'ajo'], [/MOSTAZ/, 'mostaza'], [/^ATUN/, 'atun'], [/^CAFE/, 'cafe'], [/INFUSION|^TE\b/, 'te'], [/CACAO/, 'cacao'], [/NUECES|ALMENDRA|MIX P?.*NUT|MANI\b/, 'frutos-secos'],
    [/SALMAS/, 'salmas'], [/CRAC/, 'galletas-sal'], [/^GALLETA/, 'galletas-dulces'], [/QUEQUE|MAGDALENA|DULCES|CHOCOLATE/, 'dulces'], [/TORTILLA/, 'tortillas'], [/^PAN\b.*MARR/, 'pan', .5], [/^PAN\b|CIABATTA|MARRAQUETA|HALLULLA/, 'pan'],
    [/^VINO/, 'vino'], [/^AGUA/, 'agua', 'l'], [/COLA|^BEBIDA/, 'bebidas'], [/^HIELO/, 'hielo'],
    [/TOALLA (DE )?PAPEL|^TOALLA NOVA/, 'toalla-papel'], [/TOALLA HIG/, 'toallitas'], [/SERVILLETA/, 'servilletas'], [/PAPEL HIG/, 'papel-hig'], [/PAPEL MANT/, 'papel-mant'], [/^FILM|ALUMINIO|PLASTICO ALU/, 'film'], [/BOLSAS? BAS/, 'bolsas-basura'], [/LAVALOZA/, 'lavalozas'], [/ESPONJA/, 'esponjas'],
    [/DETERGENTE/, 'detergente'], [/SUAVIZANTE/, 'suavizante'], [/LIMPIA|REMOVEDOR|DESTAPA|SAL .*SOD|CLORO/, 'limpiadores'], [/JABON (LIQ|DOVE)/, 'jabon-liq'], [/JABON/, 'jabon-ropa'], [/DESODORANTE/, 'desodorante'], [/^CR DENTAL|PASTA DENTAL/, 'pasta-dental'], [/^CEP\b|CEPILLO/, 'cepillos'], [/SHAMPOO|CAPILAR|ACONDIC/, 'shampoo'], [/PANAL/, 'panales'], [/^ADHESIVO|PEGAMENTO/, 'pegamento']
  ];
  function clasificar(name, unit) {
    const N = String(name).toUpperCase(), r = R.find(x => x[0].test(N)); if (!r) return null; let f = r[2] ?? 1, m;
    if (f === 'n') f = (m = N.match(/\b(\d{1,2})\s?U/)) ? +m[1] : 12; // huevos: unidades por caja
    else if (f === 'k') f = unit === 'kg' ? 1 : (m = N.match(/(\d+(?:\.\d+)?)\s*K?G?\b(?!.*\d)/)) && +m[1] > 0 && +m[1] <= 5 ? +m[1] : 1;
    else if (f === 'p') f = unit === 'kg' ? 1 : (m = N.match(/(\d{3,4})\s?G/)) ? +m[1] / 1000 : 1;
    else if (f === 's') f = unit === 'kg' ? 4 : 1; else if (f === 'c') f = unit === 'kg' ? 5 : 1;
    else if (f === 'l') f = (m = N.match(/(\d+(?:\.\d+)?)\s?L/)) ? +m[1] : 1;
    return { id: r[1], factor: f };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { clasificar }; else root.clasificar = clasificar;
})(typeof self !== 'undefined' ? self : globalThis);
