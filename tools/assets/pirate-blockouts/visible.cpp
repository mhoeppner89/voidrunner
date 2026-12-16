// Off-line, deterministic solid IDs. Test all authoring triangles together.
// Orthographic samples cover the whole viewing sphere, including axis views.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>
#include <array>
struct V{
    double x,y,z;
    V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
    V operator*(double k)const{return {x*k,y*k,z*k};}
    double dot(V b)const{return x*b.x+y*b.y+z*b.z;}
    V cross(V b)const{return {y*b.z-b.y*z,z*b.x-x*b.z,x*b.y-y*b.x};}
    V normal()const{return *this*(1/std::sqrt(dot(*this)));}
};
using Tri=std::array<V,3>;
int main(){
    std::vector<Tri> mesh;
    Tri f;
    while(std::fread(&f,sizeof(f),1,stdin)==1)mesh.push_back(f);
    std::vector<unsigned char> used(mesh.size());
    const int N=1536,K=128;
    std::vector<int> id(N*N);
    std::vector<float> z(N*N);
    auto draw=[&](V d){
        V u=d.cross(std::abs(d.z)>.98?V{0,1,0}:V{0,0,1}).normal(),v=d.cross(u);
        double r=0;
        for(auto t:mesh)for(V p:t)r=std::max({r,std::abs(u.dot(p)),std::abs(v.dot(p))});
        double scale=(N*.5-2)/r;
        auto proj=[&](V p){return V{N*.5+scale*u.dot(p),N*.5+scale*v.dot(p),d.dot(p)};};
        std::fill(z.begin(),z.end(),-1e9f);
        std::fill(id.begin(),id.end(),-1);
        for(unsigned i=0;i<mesh.size();i++){
            auto t=mesh[i];
            V a=proj(t[0]),b=proj(t[1]),c=proj(t[2]);
            int l=int(std::min({a.x,b.x,c.x})),h=int(std::max({a.x,b.x,c.x}));
            int top=int(std::min({a.y,b.y,c.y})),bot=int(std::max({a.y,b.y,c.y}));
            V e=b-a,g=c-a;
            double den=e.x*g.y-e.y*g.x;
            if(den<=1e-10)continue;
            for(int y=top;y<=bot;y++)for(int x=l;x<=h;x++){
                double dx=x+.5-a.x,dy=y+.5-a.y,j=dx*g.y-dy*g.x,k=dy*e.x-dx*e.y;
                if(j<0||k<0||j+k>den)continue;
                int at=y*N+x;
                double w=a.z+(e.z*j+g.z*k)/den;
                if(w>z[at]){z[at]=w;id[at]=i;}
            }
        }
        for(int i:id)if(i>=0)used[i]=1;
    };
    for(auto d:{V{1,0,0},V{0,1,0},V{0,0,1}}){draw(d);draw(d*(-1));}
    for(int i=0;i<K;i++){
        double h=2*(i+.5)/K-1,r=std::sqrt(1-h*h),phi=i*2.399963229728653;
        draw({r*std::cos(phi),r*std::sin(phi),h});
    }
    std::fwrite(used.data(),1,used.size(),stdout);
}
