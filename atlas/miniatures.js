// Transparent overview plates. The landscape remains visible between
// the towers, foliage and sails. Adjacent pins share the principal landmark.
const names=new Set(["Hobbiton","Rivendell","Minas Tirith","Erebor","Isengard","Barad-dûr","Moria","Grey Havens","Bree","Helm’s Deep","Dol Guldur","Lothlórien","Edoras","Mount Doom","Fornost","Weathertop","Black Gate","Esgaroth","Pelargir","Beorn’s Hall","Minas Morgul","Dale","Dol Amroth","Osgiliath"]);
const alternates={'Caras Galadhon':'Lothlórien','Orthanc':'Isengard','Hornburg':'Helm’s Deep','Helm\'s Deep':'Helm’s Deep','Barad-dur':'Barad-dûr','Lothlorien':'Lothlórien'};
export function miniature(name){
 const id=alternates[name]||name;
 return names.has(id)?'vignettes/'+id.normalize('NFD').toLowerCase().replace(/[^a-z]/g,'')+'.webp':'';
}
