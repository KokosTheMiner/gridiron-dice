# Jeep-Haube: weißer Stern im Kreis -> schlichter goldener Stern. perl jeep_stern.pl ein.glb goldbild.jpg aus.glb (Goldfleck im Bild: 992..1023, 256..287)
use strict;use JSON::PP;my($ein,$bild,$aus)=@ARGV;local$/;open my$F,"<:raw",$ein or die;my$b=<$F>;my$l=unpack"V",substr$b,12,4;my$d=decode_json(substr$b,20,$l);my$x=substr$b,28+$l;open my$I,"<:raw",$bild or die;my$j=<$I>;
my($n)=grep{$_->{name}eq'Rumpf'}@{$d->{nodes}};my($p)=grep{$d->{materials}[$_->{material}]{name}eq'Neuteile'}@{$d->{meshes}[$n->{mesh}]{primitives}};
sub ort{my$a=$d->{accessors}[shift];my$v=$d->{bufferViews}[$a->{bufferView}];(($v->{byteOffset}||0)+($a->{byteOffset}||0),$a->{count},$v->{byteStride},$a->{componentType})}
my($po,$pc,$ps)=ort($p->{attributes}{POSITION});my($uo,$uc,$us,$ut)=ort($p->{attributes}{TEXCOORD_0});die"uv"if$ut!=5126;my($io,$ic,undef,$it)=ort($p->{indices});$ps||=12;$us||=8;
my$w=$it==5123?2:4;my@i=unpack($w==2?'v*':'V*',substr$x,$io,$ic*$w);my(%el,@t);sub wurzel{my$k=shift;$k=$el{$k}while$el{$k}ne$k;$k}
my$ty=($n->{translation}||[0,0,0])->[1];
for(my$k=0;$k<@i;$k+=3){my@P=map{[unpack'f<3',substr$x,$po+$_*$ps,12]}@i[$k..$k+2];my@U=map{[unpack'f<2',substr$x,$uo+$_*$us,8]}@i[$k..$k+2];next if$U[0][0]<.75||$U[0][1]<.25||$U[0][1]>.5;my$g=grep{$_->[1]+$ty>1.0&&$_->[0]<1.2&&$_->[0]>.3&&abs($_->[2])<.35}@P;next if$g<3;
 my@n=map{my$q=$_;join',',map{sprintf'%.3f',$_}@$q}@P;$el{$_}//=$_ for@n;for(1,2){my($a,$c)=(wurzel($n[0]),wurzel($n[$_]));$el{$a}=$c if$a ne$c}push@t,[$k,$n[0],\@P]}
my%g;for(@t){push@{$g{wurzel($_->[1])}},$_}
my(%r);for my$k(keys%g){my($mi,$ma)=(9,-9);for my$t(@{$g{$k}}){for(@{$t->[2]}){$mi=$_->[2]if$_->[2]<$mi;$ma=$_->[2]if$_->[2]>$ma}}$r{$k}=$ma-$mi;my%R;for my$t(@{$g{$k}}){for(@{$t->[2]}){$R{sprintf"%.2f",sqrt(($_->[0]-.76)**2+$_->[2]**2)}++}}printf"Teil %d Dreiecke, Breite %.3f %s\n",scalar@{$g{$k}},$ma-$mi,join" ",map{"$_:$R{$_}"}sort keys%R}
my@k=keys%g;@k=reverse@k if@k==2&&$r{$k[0]}<$r{$k[1]};die"erwartet 2 Teile"if@k!=2;
for(@{$g{$k[0]}}){my$k=$_->[0];$i[$_]=$i[$k]for$k+1,$k+2}my%v;for my$t(@{$g{$k[1]}}){$v{$i[$t->[0]+$_]}=1 for 0..2}
substr($x,$uo+$_*$us,8)=pack'f<2',1008/1024,272/1024 for keys%v;substr($x,$io,$ic*$w)=pack($w==2?'v*':'V*',@i);
my($im)=grep{$_->{name}eq'Neuteile_Farbe'}@{$d->{images}};$x.="\0"x(-length($x)%4);push@{$d->{bufferViews}},{buffer=>0,byteOffset=>length$x,byteLength=>length$j};$im->{bufferView}=$#{$d->{bufferViews}};$x.=$j;$x.="\0"x(-length($x)%4);$d->{buffers}[0]{byteLength}=length$x;
my$q=encode_json($d);$q.=' 'x(-length($q)%4);open my$O,">:raw",$aus;print$O pack('a4VV','glTF',2,28+length($q)+length$x),pack('VV',length$q,0x4E4F534A),$q,pack('VV',length$x,0x004E4942),$x;
