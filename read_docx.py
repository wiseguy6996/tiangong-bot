from docx import Document
doc = Document(r'E:\中国古代科技\与唐朝人对话.docx')
for p in doc.paragraphs:
    if p.text.strip():
        print(p.text[:300])
