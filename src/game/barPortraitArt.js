// Speaking roles have a face in port. Pilots on the flight radio retain
// their flight gear. A rescued captain keeps the index from their save.
const portraits=new Set([
    'regular-amos','regular-cass','regular-gage','regular-kit','regular-pearl','regular-suki',
    'mara-quill','elias-neve','sana-veyr','ren-cair','ida-tell','elin-rua','ottil-veen','corin-noll','nis-kern',
    'sela-orr','lale-fras','mira-bas','ari-tovin','oss-perrin','rae-gonto','jules-kell','mei-val','vitti-dall',
    'lis-aru','orin-mae','ira-venn','juno-reed','tamsin-orl','relay-clerk','crew','stock-traffic','lane-patron',
]);

export function barPortrait(id){
    if(portraits.has(id))return './art/portraits/bar/'+id+'.webp';
    const captain=/^captain-([0-5])-[a-z0-9]+$/.exec(id);
    return captain?'./art/portraits/bar/captain-'+captain[1]+'.webp':undefined;
}
