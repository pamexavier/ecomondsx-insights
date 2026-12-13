alter table public.wellness_noticias add column if not exists imagem_url text;
update public.wellness_noticias w set imagem_url = n.imagem_url from public.noticias n where n.link = w.link and w.imagem_url is null;;
